# This app's Windows host. `minion windows` and `minion build windows` configure it with Ninja in
# a Visual Studio developer environment and pass MINION_ROOT (the minion-js package),
# MINION_DEPS, MINION_ARCH, MINION_APP_NAME, MINION_ASSETS, MINION_CONFIG and MINION_ICONS.
cmake_minimum_required(VERSION 3.24)
project(${MINION_APP_NAME} LANGUAGES C CXX)

# The runtime, SDL3, Impeller and Hermes, the enabled plugins' Windows sources, the executable's
# resources and manifest, and the install rules MSIX packaging uses.
include("${MINION_ROOT}/packages/windows/minion.cmake")

# This app's own native plugins: every .cpp file below plugins/.
file(GLOB_RECURSE app_plugins CONFIGURE_DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/plugins/*.cpp")

minion_add_app(${MINION_APP_NAME} main.cpp ${app_plugins})

# Observe the native frame boundary without scheduling a JavaScript callback on each frame.
# Instrument only the benchmark's build tree. Fail at configure time on source drift.
get_target_property(runtime_sources minion_runtime SOURCES)
set(view "${MINION_ROOT}/packages/native/desktop/view.cpp")
file(READ "${view}" source)
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${view}")
foreach(anchor "void View::frame_presented() {" "    trim_working_set()" "if (!(frames_ ? frames_->present()")
    string(FIND "${source}" "${anchor}" position)
    if(position EQUAL -1)
        message(FATAL_ERROR "Review benchmark hooks against this Minion version")
    endif()
endforeach()
string(REPLACE "void View::frame_presented() {" [=[
void View::frame_presented() {
    std::fprintf(stderr, "PRESENT %.4f %d %d\n", clock_ms(), rendered_.width, rendered_.height);
]=] source "${source}")
string(REPLACE "    trim_working_set();" [=[
    std::fprintf(stderr, "TRIM\n");
    trim_working_set();
]=] source "${source}")
string(REPLACE "if (!(frames_ ? frames_->present()" [=[
static const bool capture = std::getenv("BENCH_CAPTURE") != nullptr;
        if (capture && rendered_.width == 960 && rendered_.height == 640) {
            using Read = void (*)(int, int, int, int, unsigned, unsigned, void*);
            auto read = reinterpret_cast<Read>(eglGetProcAddress("glReadPixels"));
            std::vector<unsigned char> pixels(960 * 640 * 4);
            read(0, 0, 960, 640, 0x1908, 0x1401, pixels.data());
            std::ofstream("frame.raw", std::ios::binary)
                .write(reinterpret_cast<const char*>(pixels.data()), pixels.size());
        }
        if (!(frames_ ? frames_->present()]=] source "${source}")
file(WRITE "${CMAKE_CURRENT_BINARY_DIR}/bench_view.cpp" "${source}")
list(FILTER runtime_sources EXCLUDE REGEX "desktop/view[.]cpp$")
set_property(TARGET minion_runtime PROPERTY SOURCES "${runtime_sources};${CMAKE_CURRENT_BINARY_DIR}/bench_view.cpp")
