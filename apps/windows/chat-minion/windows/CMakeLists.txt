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
