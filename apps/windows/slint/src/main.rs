#![windows_subsystem = "windows"]
mod data;
use slint::{Color, ComponentHandle, Image};
slint::slint! {
 import {ListView} from "std-widgets.slint";
 component Row inherits Rectangle {
   in property<int> i;
   in property<bool> photo;
   in property<bool> small;
   in property<[image]> photos;
   in property<[color]> colors;
   in property<[string]> subtitles;
   height:small?48px:photo?88px:72px;
   if !root.photo: Rectangle {x:16px;width:root.small?32px:48px;height:self.width;border-radius:root.small?8px:24px;background:root.colors[mod(parent.i,24)];}
   if root.photo: Rectangle { property <int> index:parent.i;x:16px;width:96px;height:72px;clip:true;border-radius:8px;
    Image {source:root.photos[mod(parent.index,24)];width:96px;height:72px;image-fit:cover;}
   }
   Text {x:root.photo?124px:root.small?60px:76px;y:root.photo?34px:root.small?6px:17px;height:20px;
    text:(root.photo?"Photo #":root.small?"Row ":"Item #")+parent.i;font-size:root.small?15px:16px;font-weight:root.photo?400:700;color:#19232d;}
   if !root.photo: Text {x:root.small?60px:76px;y:root.small?26px:37px;text:root.subtitles[mod(parent.i,5)];font-size:root.small?12px:14px;color:#5b6672;}
   if !root.photo && !root.small: Text {x:parent.width - self.width - 16px;text:mod(parent.i*7919,10000);font-size:14px;color:#19232d;}
  }
 export component Bench inherits Window {
  width:960px; height:640px; background:white; default-font-family:"Segoe UI";
  in property <[color]> colors;
  in property <[string]> subtitles;
  in property <[image]> photos;
  in-out property <int> phase:0;
  property <duration> start:0ms;
  property <float> t:phase==2 || phase==4 || phase==8 ? min(4,(animation-tick() - start)/1s) : 0;
  property <bool> small:phase==5;
  property <bool> photo:phase==3 || phase==4;
  if phase>=1 && phase<=4: ListView {
   width:960px;height:640px;
   horizontal-scrollbar-policy: always-off;
   vertical-scrollbar-policy: always-off;
   content-y: -round(root.t*1800)*1px;
   for item[i] in (root.photo?300:1000): Row {
    width:960px; i:i;photo:root.photo;photos:root.photos;colors:root.colors;subtitles:root.subtitles;
   }
  }
  for j in (small?600:0): Row {x:0px;y:j*48px;width:960px;i:j;small:true;colors:root.colors;subtitles:root.subtitles;}
  if phase==6 || phase==7: Text {font-size:32px;text:"Count "+(root.phase - 6);color:#19232d;}
  for i in (phase==8?300:0): Rectangle {
   x:(0.5 + 0.45*sin((root.t*(0.5 + mod(i,7)*0.15) + i)*1rad))*940px;
   y:(0.5 + 0.45*cos((root.t*(0.4 + mod(i,5)*0.2) + i*1.3)*1rad))*620px;
   width:20px;height:20px;border-radius:4px;background:root.colors[mod(i,24)];
  }
  Rectangle {x:0px;y:0px;width:12px;height:12px;background:root.colors[root.phase];}
  callback load-pictures();
  TouchArea {clicked=>{if root.phase==0 { root.phase=[1,3,5,6,8][floor(self.mouse-x/192px)]; }else{root.phase+=1;}if root.phase==3 {root.load-pictures();}root.start=animation-tick();}}
 }
}
fn main() {
    slint::BackendSelector::new()
        .backend_name("winit".into())
        .renderer_name("femtovg".into())
        .select()
        .unwrap();
    let w = Bench::new().unwrap();
    w.set_colors(slint::ModelRc::from(
        data::COLORS
            .map(|c| Color::from_argb_encoded(c | 0xff000000))
            .as_slice(),
    ));
    w.set_subtitles(slint::ModelRc::from(
        data::SUB.map(slint::SharedString::from).as_slice(),
    ));
    let weak = w.as_weak();
    w.on_load_pictures(move || {
        let pics: Vec<Image> = (0..24)
            .map(|i| {
                Image::load_from_path(std::path::Path::new(&format!("photos/img_{i}.jpg"))).unwrap()
            })
            .collect();
        weak.unwrap()
            .set_photos(slint::ModelRc::from(pics.as_slice()));
    });
    let handle = w.as_weak();
    let origin = std::time::Instant::now();
    let mut last = -1;
    let mut times = Vec::new();
    let capture = std::env::var_os("BENCH_CAPTURE").is_some();
    w.window()
        .set_rendering_notifier(move |state, api| {
            if !matches!(state, slint::RenderingState::AfterRendering) {
                return;
            }
            let p = handle.unwrap().get_phase();
            if last != p {
                last = p;
                times.clear();
                std::fs::write("phase.txt", p.to_string()).unwrap();
            }
            if matches!(p, 2 | 4 | 8) {
                let now = origin.elapsed().as_secs_f64() * 1000.;
                times.push(now);
                if now - times[0] > 3650.
                    && now - times[0] < 3800.
                    && !std::path::Path::new(&format!("times{p}.txt")).exists()
                {
                    std::fs::write(format!("times{p}.txt"), format!("{times:?}")).unwrap();
                }
            }
            if capture
                && (!matches!(p, 2 | 4) || times.last().unwrap() - times[0] > 3940.)
                && (matches!(p, 2 | 4) || !std::path::Path::new(&format!("shot{p}.rgb")).exists())
            {
                if let slint::GraphicsAPI::NativeOpenGL { get_proc_address } = api {
                    let mut buf = vec![0u8; 960 * 640 * 4];
                    unsafe {
                        let read: unsafe extern "system" fn(i32, i32, i32, i32, u32, u32, *mut u8) =
                            std::mem::transmute(get_proc_address(c"glReadPixels"));
                        read(0, 0, 960, 640, 0x1908, 0x1401, buf.as_mut_ptr())
                    }
                    std::fs::write(format!("shot{p}.rgb"), buf).unwrap();
                }
            }
        })
        .unwrap();
    if let Ok(x) = std::env::var("BENCH_X") {
        w.window().set_position(slint::PhysicalPosition::new(x.parse().unwrap(), 166));
    }
    w.run().unwrap();
}
