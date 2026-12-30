use std::{
    cell::{Cell, RefCell},
    sync::{Arc, LazyLock},
};

use gpui::{App, RenderImage, SharedString};
use image::{Frame, RgbaImage};
use windows::{
    Win32::{
        Foundation::RECT,
        Graphics::{
            Direct3D::D3D_DRIVER_TYPE_HARDWARE,
            Direct3D11::{
                D3D11_BIND_RENDER_TARGET, D3D11_CPU_ACCESS_READ, D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                D3D11_CREATE_DEVICE_VIDEO_SUPPORT, D3D11_MAP_READ, D3D11_MAPPED_SUBRESOURCE,
                D3D11_SDK_VERSION, D3D11_TEXTURE2D_DESC, D3D11_USAGE_DEFAULT, D3D11_USAGE_STAGING,
                D3D11CreateDevice, ID3D11Device, ID3D11DeviceContext, ID3D11Multithread,
                ID3D11Texture2D,
            },
            Dxgi::Common::{DXGI_FORMAT_B8G8R8A8_UNORM, DXGI_SAMPLE_DESC},
        },
        Media::MediaFoundation::{
            CLSID_MFMediaEngineClassFactory, IMFAttributes, IMFDXGIDeviceManager, IMFMediaEngine,
            IMFMediaEngineClassFactory, IMFMediaEngineNotify, IMFMediaEngineNotify_Impl,
            MF_MEDIA_ENGINE_CALLBACK, MF_MEDIA_ENGINE_DXGI_MANAGER,
            MF_MEDIA_ENGINE_VIDEO_OUTPUT_FORMAT, MF_VERSION, MFCreateAttributes,
            MFCreateDXGIDeviceManager, MFSTARTUP_FULL, MFStartup,
        },
        System::Com::{CLSCTX_INPROC_SERVER, CoCreateInstance},
    },
    core::{BSTR, Interface, Result, implement},
};

use crate::data::media_url;

const HAS_CURRENT_FRAME: u16 = 2;

// test runs set it, everything then plays without any sound
pub static IS_SILENT: LazyLock<bool> = LazyLock::new(|| std::env::var_os("BENCH_SILENT").is_some());

thread_local! {
    // never freed, Direct3D cannot be released while the thread ends
    static GRAPHICS: &'static Graphics = Box::leak(Box::new(Graphics::new().unwrap()));
}

// one device for all players
struct Graphics {
    device: ID3D11Device,
    context: ID3D11DeviceContext,
    manager: IMFDXGIDeviceManager,
    factory: IMFMediaEngineClassFactory,
}

impl Graphics {
    fn new() -> Result<Self> {
        let mut device = None;
        let mut context = None;
        let mut manager = None;
        let mut token = 0;

        unsafe {
            MFStartup(MF_VERSION, MFSTARTUP_FULL)?;
            D3D11CreateDevice(
                None,
                D3D_DRIVER_TYPE_HARDWARE,
                Default::default(),
                D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_VIDEO_SUPPORT,
                None,
                D3D11_SDK_VERSION,
                Some(&mut device),
                None,
                Some(&mut context),
            )?;
            MFCreateDXGIDeviceManager(&mut token, &mut manager)?;
        }

        let device: ID3D11Device = device.unwrap();
        let manager: IMFDXGIDeviceManager = manager.unwrap();

        // the decoder uses the device from its own threads
        unsafe {
            let _ = device
                .cast::<ID3D11Multithread>()?
                .SetMultithreadProtected(true);
            manager.ResetDevice(&device, token)?;
        }

        Ok(Self {
            device,
            context: context.unwrap(),
            manager,
            factory: unsafe {
                CoCreateInstance(&CLSID_MFMediaEngineClassFactory, None, CLSCTX_INPROC_SERVER)?
            },
        })
    }

    fn create_texture(&self, width: u32, height: u32, is_staging: bool) -> Result<ID3D11Texture2D> {
        let mut texture = None;
        let description = D3D11_TEXTURE2D_DESC {
            Width: width,
            Height: height,
            MipLevels: 1,
            ArraySize: 1,
            Format: DXGI_FORMAT_B8G8R8A8_UNORM,
            SampleDesc: DXGI_SAMPLE_DESC {
                Count: 1,
                Quality: 0,
            },
            Usage: if is_staging {
                D3D11_USAGE_STAGING
            } else {
                D3D11_USAGE_DEFAULT
            },
            BindFlags: if is_staging {
                0
            } else {
                D3D11_BIND_RENDER_TARGET.0 as u32
            },
            CPUAccessFlags: if is_staging {
                D3D11_CPU_ACCESS_READ.0 as u32
            } else {
                0
            },
            MiscFlags: 0,
        };

        unsafe {
            self.device
                .CreateTexture2D(&description, None, Some(&mut texture))?;
        }

        Ok(texture.unwrap())
    }
}

// the engine needs a listener, the state is read in every frame instead
#[implement(IMFMediaEngineNotify)]
struct Events;

impl IMFMediaEngineNotify_Impl for Events_Impl {
    fn EventNotify(&self, _: u32, _: usize, _: u32) -> Result<()> {
        Ok(())
    }
}

struct Target {
    width: u32,
    height: u32,
    texture: ID3D11Texture2D,
    staging: ID3D11Texture2D,
}

// Media Foundation's own player. gpui has no video element, so each frame is scaled to the size
// it is shown at and handed over as an image
pub struct VideoPlayer {
    engine: IMFMediaEngine,
    start: Cell<f64>,
    volume: Cell<f64>,
    is_muted: Cell<bool>,
    shown_time: Cell<i64>,
    target: RefCell<Option<Target>>,
    frame: RefCell<Option<Arc<RenderImage>>>,
}

impl VideoPlayer {
    pub fn new(file: &SharedString, start: f64) -> Result<Self> {
        let engine = GRAPHICS.with(|graphics| -> Result<IMFMediaEngine> {
            let mut attributes: Option<IMFAttributes> = None;
            let events: IMFMediaEngineNotify = Events.into();

            unsafe {
                MFCreateAttributes(&mut attributes, 3)?;
                let attributes = attributes.unwrap();
                attributes.SetUnknown(&MF_MEDIA_ENGINE_CALLBACK, &events)?;
                attributes.SetUnknown(&MF_MEDIA_ENGINE_DXGI_MANAGER, &graphics.manager)?;
                attributes.SetUINT32(
                    &MF_MEDIA_ENGINE_VIDEO_OUTPUT_FORMAT,
                    DXGI_FORMAT_B8G8R8A8_UNORM.0 as u32,
                )?;

                graphics.factory.CreateInstance(0, &attributes)
            }
        })?;

        unsafe {
            engine.SetMuted(true)?;

            if *IS_SILENT {
                engine.SetVolume(0.)?;
            }

            engine.SetLoop(true)?;
            engine.SetSource(&BSTR::from(media_url(file)))?;
        }

        Ok(Self {
            engine,
            start: Cell::new(start),
            volume: Cell::new(1.),
            is_muted: Cell::new(true),
            shown_time: Cell::new(-1),
            target: RefCell::new(None),
            frame: RefCell::new(None),
        })
    }

    pub fn set_playing(&self, is_playing: bool) {
        unsafe {
            if is_playing {
                self.engine.Play().ok();
            } else {
                self.engine.Pause().ok();
            }
        }
    }

    pub fn is_playing(&self) -> bool {
        unsafe { !self.engine.IsPaused().as_bool() }
    }

    pub fn position(&self) -> f64 {
        if self.start.get() > 0. {
            self.start.get()
        } else {
            unsafe { self.engine.GetCurrentTime() }
        }
    }

    pub fn duration(&self) -> f64 {
        unsafe { self.engine.GetDuration() }
    }

    pub fn seek(&self, position: f64) {
        unsafe {
            self.engine
                .SetCurrentTime(position.clamp(0., self.duration()))
                .ok();
        }
    }

    // the controls show these values in a silent run too, only the engine stays silent
    pub fn volume(&self) -> f64 {
        self.volume.get()
    }

    pub fn set_volume(&self, volume: f64) {
        self.volume.set(volume.clamp(0., 1.));

        if !*IS_SILENT {
            unsafe { self.engine.SetVolume(self.volume.get()).ok() };
        }
    }

    pub fn is_muted(&self) -> bool {
        self.is_muted.get()
    }

    pub fn set_muted(&self, is_muted: bool) {
        self.is_muted.set(is_muted);

        if !*IS_SILENT {
            unsafe { self.engine.SetMuted(is_muted).ok() };
        }
    }

    pub fn frame(&self) -> Option<Arc<RenderImage>> {
        self.frame.borrow().clone()
    }

    // takes the frame that is due now, if there is a new one
    pub fn update(&self, width: u32, height: u32, cx: &mut App) {
        if unsafe { self.engine.GetReadyState() } < HAS_CURRENT_FRAME {
            return;
        }

        let start = self.start.take();

        if start > 0. {
            self.seek(start);
            return;
        }

        let Ok(time) = (unsafe { self.engine.OnVideoStreamTick() }) else {
            return;
        };
        let has_size = self
            .target
            .borrow()
            .as_ref()
            .is_some_and(|target| target.width == width && target.height == height);

        if time == self.shown_time.get() && has_size {
            return;
        }

        if let Ok(image) = self.read_frame(width, height, has_size) {
            self.shown_time.set(time);

            if let Some(previous) = self.frame.replace(Some(Arc::new(image))) {
                cx.drop_image(previous, None);
            }
        }
    }

    pub fn release(&self, cx: &mut App) {
        if let Some(frame) = self.frame.take() {
            cx.drop_image(frame, None);
        }
    }

    fn read_frame(&self, width: u32, height: u32, has_size: bool) -> Result<RenderImage> {
        GRAPHICS.with(|graphics| {
            if !has_size {
                *self.target.borrow_mut() = Some(Target {
                    width,
                    height,
                    texture: graphics.create_texture(width, height, false)?,
                    staging: graphics.create_texture(width, height, true)?,
                });
            }

            let target = self.target.borrow();
            let target = target.as_ref().unwrap();
            let area = RECT {
                left: 0,
                top: 0,
                right: width as i32,
                bottom: height as i32,
            };
            let mut mapped = D3D11_MAPPED_SUBRESOURCE::default();
            let row = width as usize * 4;
            let mut pixels = Vec::with_capacity(row * height as usize);

            unsafe {
                self.engine
                    .TransferVideoFrame(&target.texture, None, &area, None)?;
                graphics
                    .context
                    .CopyResource(&target.staging, &target.texture);
                graphics
                    .context
                    .Map(&target.staging, 0, D3D11_MAP_READ, 0, Some(&mut mapped))?;

                for line in 0..height as usize {
                    let start = mapped
                        .pData
                        .cast::<u8>()
                        .add(line * mapped.RowPitch as usize);
                    pixels.extend_from_slice(std::slice::from_raw_parts(start, row));
                }

                graphics.context.Unmap(&target.staging, 0);
            }

            // the format of the video has no alpha
            for pixel in pixels.chunks_exact_mut(4) {
                pixel[3] = 255;
            }

            let image = RgbaImage::from_raw(width, height, pixels).unwrap();

            Ok(RenderImage::new([Frame::new(image)]))
        })
    }
}

impl Drop for VideoPlayer {
    fn drop(&mut self) {
        unsafe { self.engine.Shutdown().ok() };
    }
}
