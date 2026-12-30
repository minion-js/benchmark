//! Test hook: reads commands from the standard input and sends their events to the window.
//! Only built with the feature `driver`.

use std::{
    io::BufRead,
    process::Command,
    time::{Duration, Instant},
};

use i_slint_core::{
    input::{BackendMouseEvent, TouchPhase},
    lengths::LogicalPoint,
};
use slint::{
    ComponentHandle, LogicalPosition, SharedString, Weak,
    platform::{Key, PointerEventButton, WindowEvent},
};

use crate::App;

const WHEEL_STEP: f32 = 100. / 12.;
const WHEEL_TIME: Duration = Duration::from_millis(4);

fn run(app: &App, line: &str) {
    let mut words = line.split_whitespace();
    let command = words.next().unwrap();
    let rest = line[command.len()..].trim_start();
    let numbers: Vec<f32> = words.map_while(|word| word.parse().ok()).collect();
    let send = |event| app.window().dispatch_event(event);
    let key = |text: SharedString| {
        send(WindowEvent::KeyPressed { text: text.clone() });
        send(WindowEvent::KeyReleased { text });
    };
    let position = || LogicalPosition::new(numbers[0], numbers[1]);
    let press = |button| {
        send(WindowEvent::PointerPressed {
            position: position(),
            button,
        })
    };
    let release = |button| {
        send(WindowEvent::PointerReleased {
            position: position(),
            button,
        })
    };

    match command {
        "move" => send(WindowEvent::PointerMoved {
            position: position(),
        }),
        "click" => {
            send(WindowEvent::PointerMoved {
                position: position(),
            });
            press(PointerEventButton::Left);
            release(PointerEventButton::Left);
        }
        "press" => press(PointerEventButton::Left),
        "release" => release(PointerEventButton::Left),
        "menu" => {
            press(PointerEventButton::Right);
            release(PointerEventButton::Right);
        }
        "step" => send(WindowEvent::internal(BackendMouseEvent::Wheel {
            position: LogicalPoint::new(numbers[0], numbers[1]),
            delta_x: 0.,
            delta_y: numbers[2],
            phase: TouchPhase::Moved,
        })),
        "type" => rest
            .chars()
            .for_each(|letter| key(SharedString::from(letter))),
        "key" => key(match rest {
            "Enter" => Key::Return.into(),
            "Escape" => Key::Escape.into(),
            "Left" => Key::LeftArrow.into(),
            "Right" => Key::RightArrow.into(),
            "Up" => Key::UpArrow.into(),
            _ => " ".into(),
        }),
        "newline" => {
            send(WindowEvent::KeyPressed {
                text: Key::Shift.into(),
            });
            key(Key::Return.into());
            send(WindowEvent::KeyReleased {
                text: Key::Shift.into(),
            });
        }
        "size" => app
            .window()
            .set_size(slint::LogicalSize::new(numbers[0], numbers[1])),
        "minimize" => app.window().set_minimized(numbers[0] == 1.),
        "shot" => {
            let pixels = app.window().take_snapshot().unwrap();
            image::save_buffer(
                rest,
                pixels.as_bytes(),
                pixels.width(),
                pixels.height(),
                image::ExtendedColorType::Rgba8,
            )
            .unwrap();
        }
        "quit" => slint::quit_event_loop().unwrap(),
        _ => panic!("unknown command {command}"),
    }
}

pub fn start(app: Weak<App>) {
    std::thread::spawn(move || {
        for line in std::io::stdin().lock().lines().map_while(Result::ok) {
            if let Some(milliseconds) = line.strip_prefix("wait ") {
                std::thread::sleep(Duration::from_millis(milliseconds.trim().parse().unwrap()));
            } else if let Some(seconds) = line.strip_prefix("stream ") {
                let url = format!("http://127.0.0.1:8787/control/stream?seconds={seconds}");
                let status = Command::new("curl")
                    .args(["-s", "-X", "POST", &url])
                    .status();
                assert!(status.unwrap().success());
            } else if let Some(rest) = line.strip_prefix("wheel ") {
                // small steps, 2,083 px per second
                let numbers: Vec<f32> = rest
                    .split_whitespace()
                    .map(|word| word.parse().unwrap())
                    .collect();
                let count = (numbers[2].abs() / WHEEL_STEP).round();
                let step = numbers[2] / count;
                let started = Instant::now();

                for index in 1..=count as u32 {
                    let line = format!("step {} {} {step}", numbers[0], numbers[1]);
                    app.upgrade_in_event_loop(move |app| run(&app, &line))
                        .unwrap();
                    let due = started + WHEEL_TIME * index;
                    std::thread::sleep(due.saturating_duration_since(Instant::now()));
                }
            } else if !line.is_empty() {
                app.upgrade_in_event_loop(move |app| run(&app, &line))
                    .unwrap();
            }
        }
    });
}
