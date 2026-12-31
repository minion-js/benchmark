// Real input for one window. A guard sees every event of a person and stops at once.
#include <atomic>
#include <thread>
#include <windows.h>

#define API extern "C" __declspec(dllexport)

// Results of every call that sends input
enum { SENT, FOREIGN, NOT_IN_FRONT, CURSOR_MOVED, COVERED };

// The test of the guard marks its own event with this value
constexpr ULONG_PTR FAKE = 0x46414b45;

namespace {
std::atomic<bool> foreign = false;
std::thread watcher;
DWORD watcherId = 0;
DWORD target = 0;
POINT place{};
LARGE_INTEGER frequency;
WORD heldKey = 0;
DWORD heldButton = 0;

double now() {
  LARGE_INTEGER t;
  QueryPerformanceCounter(&t);
  return double(t.QuadPart) / frequency.QuadPart;
}

// Sleep() is too coarse: Windows ignores a finer timer for a process without a visible window
void waitUntil(double time) {
  static HANDLE timer = CreateWaitableTimerExW(
      nullptr, nullptr, CREATE_WAITABLE_TIMER_HIGH_RESOLUTION, TIMER_ALL_ACCESS);
  if (double rest = time - now() - 0.001; rest > 0) {
    LARGE_INTEGER due;
    due.QuadPart = -LONGLONG(rest * 1e7);
    SetWaitableTimer(timer, &due, 0, nullptr, nullptr, FALSE);
    WaitForSingleObject(timer, INFINITE);
  }
  while (now() < time)
    YieldProcessor();
}

LRESULT CALLBACK onMouse(int code, WPARAM w, LPARAM l) {
  auto event = reinterpret_cast<MSLLHOOKSTRUCT *>(l);
  if (code == HC_ACTION &&
      (!(event->flags & LLMHF_INJECTED) || event->dwExtraInfo == FAKE))
    foreign = true;
  return CallNextHookEx(nullptr, code, w, l);
}

LRESULT CALLBACK onKey(int code, WPARAM w, LPARAM l) {
  auto event = reinterpret_cast<KBDLLHOOKSTRUCT *>(l);
  if (code == HC_ACTION &&
      (!(event->flags & LLKHF_INJECTED) || event->dwExtraInfo == FAKE))
    foreign = true;
  return CallNextHookEx(nullptr, code, w, l);
}

void sendKey(WORD key, wchar_t unit, bool up) {
  INPUT i{INPUT_KEYBOARD};
  i.ki.wVk = key;
  i.ki.wScan = unit ? unit : WORD(MapVirtualKeyW(key, MAPVK_VK_TO_VSC));
  i.ki.dwFlags = (unit ? KEYEVENTF_UNICODE : 0) | (up ? KEYEVENTF_KEYUP : 0);
  if (key >= VK_PRIOR && key <= VK_DOWN)
    i.ki.dwFlags |= KEYEVENTF_EXTENDEDKEY;
  SendInput(1, &i, sizeof i);
}

void sendMouse(DWORD flags, DWORD data = 0, LONG x = 0, LONG y = 0) {
  INPUT i{INPUT_MOUSE};
  i.mi = {x, y, data, flags, 0, 0};
  SendInput(1, &i, sizeof i);
}

DWORD owner(HWND window) {
  DWORD id = 0;
  GetWindowThreadProcessId(window, &id);
  return id;
}

int check(bool pointer) {
  if (foreign)
    return FOREIGN;
  if (!target || owner(GetForegroundWindow()) != target)
    return NOT_IN_FRONT;
  if (!pointer)
    return SENT;
  POINT p;
  GetCursorPos(&p);
  if (p.x != place.x || p.y != place.y)
    return CURSOR_MOVED;
  return owner(WindowFromPoint(p)) == target ? SENT : COVERED;
}
} // namespace

API void releaseAll() {
  if (heldButton)
    sendMouse(heldButton == MOUSEEVENTF_LEFTDOWN ? MOUSEEVENTF_LEFTUP
                                                 : MOUSEEVENTF_RIGHTUP);
  if (heldKey)
    sendKey(heldKey, 0, true);
  heldButton = 0;
  heldKey = 0;
}

namespace {
int refuse(int reason) {
  if (reason)
    releaseAll();
  return reason;
}
} // namespace

API bool startGuard() {
  QueryPerformanceFrequency(&frequency);
  std::atomic<int> ready = 0;
  watcher = std::thread([&ready] {
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_TIME_CRITICAL);
    watcherId = GetCurrentThreadId();
    HMODULE self = GetModuleHandleW(nullptr);
    HHOOK mouse = SetWindowsHookExW(WH_MOUSE_LL, onMouse, self, 0);
    HHOOK keys = SetWindowsHookExW(WH_KEYBOARD_LL, onKey, self, 0);
    ready = mouse && keys ? 1 : -1;
    MSG message;
    while (GetMessageW(&message, nullptr, 0, 0) > 0) {
    }
    UnhookWindowsHookEx(mouse);
    UnhookWindowsHookEx(keys);
  });
  while (!ready)
    Sleep(1);
  return ready == 1;
}

API void stopGuard() {
  releaseAll();
  PostThreadMessageW(watcherId, WM_QUIT, 0, 0);
  watcher.join();
}

API bool sawForeignInput() { return foreign; }

// Looks like a person who moves the mouse by one pixel
API void fakeForeignInput() {
  INPUT i{INPUT_MOUSE};
  i.mi = {1, 0, 0, MOUSEEVENTF_MOVE, 0, FAKE};
  SendInput(1, &i, sizeof i);
}

// Input goes to windows of this process only
API void aim(DWORD process) { target = process; }

API int movePointer(int x, int y) {
  if (int reason = check(false))
    return refuse(reason);
  int width = GetSystemMetrics(SM_CXSCREEN),
      height = GetSystemMetrics(SM_CYSCREEN);
  sendMouse(MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE, 0,
            (x * 65536 + 32768) / width, (y * 65536 + 32768) / height);
  for (int i = 0; i < 50; i++) {
    GetCursorPos(&place);
    if (place.x == x && place.y == y)
      return SENT;
    Sleep(1);
  }
  return refuse(CURSOR_MOVED);
}

API int button(bool right, bool up, double *time) {
  if (!up)
    if (int reason = check(true))
      return refuse(reason);
  DWORD down = right ? MOUSEEVENTF_RIGHTDOWN : MOUSEEVENTF_LEFTDOWN;
  heldButton = up ? 0 : down;
  *time = now();
  sendMouse(up ? down << 1 : down);
  return refuse(foreign ? FOREIGN : SENT);
}

// `late` is the largest delay of a step
API int wheel(int units, int count, double interval, double *first,
              double *last, double *late) {
  double start = now();
  *late = 0;
  for (int i = 0; i < count; i++) {
    waitUntil(start + i * interval);
    if (int reason = check(true))
      return refuse(reason);
    *last = now();
    *late = max(*late, *last - start - i * interval);
    if (!i)
      *first = *last;
    sendMouse(MOUSEEVENTF_WHEEL, DWORD(units));
  }
  return SENT;
}

// Moves with a held button. The window under the pointer may lag behind while it is resized.
API int drag(int dx, int count, double interval, double *first, double *last) {
  double start = now();
  int width = GetSystemMetrics(SM_CXSCREEN),
      height = GetSystemMetrics(SM_CYSCREEN);
  for (int i = 0; i < count; i++) {
    waitUntil(start + i * interval);
    if (int reason = check(false))
      return refuse(reason);
    POINT p;
    GetCursorPos(&p);
    if (p.x != place.x || p.y != place.y)
      return refuse(CURSOR_MOVED);
    *last = now();
    if (!i)
      *first = *last;
    place.x += dx;
    sendMouse(MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE, 0,
              (place.x * 65536 + 32768) / width,
              (place.y * 65536 + 32768) / height);
  }
  return SENT;
}

// A key by its code, or one UTF-16 unit as text input
API int key(WORD code, wchar_t unit, bool up, double *time) {
  if (!up)
    if (int reason = check(false))
      return refuse(reason);
  *time = now();
  sendKey(code, unit, up);
  if (code)
    heldKey = up ? 0 : code;
  return refuse(foreign ? FOREIGN : SENT);
}
