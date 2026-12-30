use i_slint_core::{
    input::{BackendMouseEvent, TouchPhase},
    lengths::LogicalPoint,
};
use slint::{
    BackendSelector, LogicalPosition, Window,
    platform::WindowEvent,
    winit_030::{
        CustomApplicationHandler, EventResult, WinitWindowAccessor,
        winit::{
            self,
            dpi::{PhysicalPosition, PhysicalSize},
            event::{MouseScrollDelta, WindowEvent as WinitEvent},
            event_loop::ActiveEventLoop,
            window::WindowId,
        },
    },
};

const NOTCH: f32 = 100.;

/// Slint scrolls 60 px for a notch and has no setting for it. This hands it the same event with 100.
#[derive(Default)]
struct WheelDistance {
    pointer: LogicalPoint,
}

impl CustomApplicationHandler for WheelDistance {
    fn window_event(
        &mut self,
        _event_loop: &ActiveEventLoop,
        _id: WindowId,
        _winit_window: Option<&winit::window::Window>,
        window: Option<&Window>,
        event: &WinitEvent,
    ) -> EventResult {
        let Some(window) = window else {
            return EventResult::Propagate;
        };

        match event {
            WinitEvent::CursorMoved { position, .. } => {
                let position = position.to_logical(window.scale_factor().into());
                self.pointer = LogicalPoint::new(position.x, position.y);
            }
            WinitEvent::MouseWheel {
                delta: MouseScrollDelta::LineDelta(x, y),
                ..
            } => {
                let event = WindowEvent::internal(BackendMouseEvent::Wheel {
                    position: self.pointer,
                    delta_x: x * NOTCH,
                    delta_y: y * NOTCH,
                    phase: TouchPhase::Moved,
                });
                window.dispatch_event(event);

                return EventResult::PreventDefault;
            }
            _ => {}
        }

        EventResult::Propagate
    }
}

/// The driver puts the window on a chosen monitor without taking the focus.
fn position_from_driver() -> Option<PhysicalPosition<i32>> {
    let x = std::env::var("BENCH_X").ok()?.parse().unwrap();
    let y = std::env::var("BENCH_Y").map_or(0, |y| y.parse().unwrap());

    Some(PhysicalPosition::new(x, y))
}

/// Place of the content of the window on its monitor, and the size of the monitor in pixels.
pub fn place_on_screen(window: &Window) -> (LogicalPosition, PhysicalSize<u32>) {
    window
        .with_winit_window(|winit_window| {
            let monitor = winit_window.current_monitor().unwrap();
            let content = winit_window.inner_position().unwrap();
            let scale = window.scale_factor();
            let offset = LogicalPosition::new(
                (content.x - monitor.position().x) as f32 / scale,
                (content.y - monitor.position().y) as f32 / scale,
            );

            (offset, monitor.size())
        })
        .unwrap()
}

pub fn select_backend() {
    BackendSelector::new()
        .backend_name("winit".into())
        .renderer_name("femtovg".into())
        .with_winit_custom_application_handler(WheelDistance::default())
        .with_winit_window_attributes_hook(|attributes| match position_from_driver() {
            Some(position) => attributes.with_position(position).with_active(false),
            None => attributes,
        })
        .select()
        .unwrap();
}
