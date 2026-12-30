// The app's entry point. minion::run opens the main window, starts the JavaScript runtime with
// the bundle in assets/ and returns the exit code once the main window closes.
#include <minion/application.h>

int main(int argc, char **argv) {
    return minion::run(argc, argv);
}
