#include <atomic>
#include <d3d11.h>
#include <dxgi1_2.h>
#include <cmath>
#include <mutex>
#include <thread>
#include <vector>
#include <windows.h>
#include <wrl/client.h>
using Microsoft::WRL::ComPtr;

#define API extern "C" __declspec(dllexport)
#define CHECK(call)                                                            \
  do {                                                                         \
    HRESULT result = (call);                                                   \
    if (FAILED(result))                                                        \
      return result;                                                           \
  } while (0)

namespace {
ComPtr<ID3D11Device> device;
ComPtr<ID3D11DeviceContext> context;
ComPtr<IDXGIOutputDuplication> output;
ComPtr<ID3D11Texture2D> pixel;
LARGE_INTEGER frequency;
POINT origin;
} // namespace

API HRESULT openOutput(int left, int top) {
  QueryPerformanceFrequency(&frequency);
  CHECK(D3D11CreateDevice(nullptr, D3D_DRIVER_TYPE_HARDWARE, nullptr, 0,
                          nullptr, 0, D3D11_SDK_VERSION, &device, nullptr,
                          &context));
  ComPtr<IDXGIDevice> dx;
  CHECK(device.As(&dx));
  ComPtr<IDXGIAdapter> adapter;
  CHECK(dx->GetAdapter(&adapter));
  for (UINT i = 0;; i++) {
    ComPtr<IDXGIOutput> monitor;
    CHECK(adapter->EnumOutputs(i, &monitor));
    DXGI_OUTPUT_DESC desc{};
    CHECK(monitor->GetDesc(&desc));
    if (!desc.AttachedToDesktop || desc.DesktopCoordinates.left != left ||
        desc.DesktopCoordinates.top != top)
      continue;
    origin = {left, top};
    ComPtr<IDXGIOutput1> monitorOutput;
    CHECK(monitor.As(&monitorOutput));
    CHECK(monitorOutput->DuplicateOutput(device.Get(), &output));
    break;
  }
  D3D11_TEXTURE2D_DESC d{};
  d.Width = d.Height = d.MipLevels = d.ArraySize = d.SampleDesc.Count = 1;
  d.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
  d.Usage = D3D11_USAGE_STAGING;
  d.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
  return device->CreateTexture2D(&d, nullptr, &pixel);
}

// Only copy the marker pixel. No desktop image is stored.
API HRESULT sample(int screenX, int screenY, double *timestamp, UINT *rgb,
                   UINT *accumulated) {
  UINT x = screenX - origin.x, y = screenY - origin.y;
  DXGI_OUTDUPL_FRAME_INFO frame{};
  ComPtr<IDXGIResource> resource;
  HRESULT hr = output->AcquireNextFrame(12, &frame, &resource);
  if (hr == DXGI_ERROR_WAIT_TIMEOUT)
    return S_FALSE;
  CHECK(hr);
  struct Release {
    ~Release() { output->ReleaseFrame(); }
  } release;
  if (!frame.LastPresentTime.QuadPart)
    return S_FALSE;
  *timestamp = double(frame.LastPresentTime.QuadPart) / frequency.QuadPart;
  *accumulated = frame.AccumulatedFrames;
  ComPtr<ID3D11Texture2D> src;
  CHECK(resource.As(&src));
  D3D11_TEXTURE2D_DESC d;
  src->GetDesc(&d);
  if (x >= d.Width || y >= d.Height)
    return E_INVALIDARG;
  D3D11_BOX box{x, y, 0, x + 1, y + 1, 1};
  context->CopySubresourceRegion(pixel.Get(), 0, 0, 0, 0, src.Get(), 0, &box);
  D3D11_MAPPED_SUBRESOURCE map{};
  CHECK(context->Map(pixel.Get(), 0, D3D11_MAP_READ, 0, &map));
  *rgb = *static_cast<UINT *>(map.pData) & 0xffffff;
  context->Unmap(pixel.Get(), 0);
  return S_OK;
}

// A separate device and thread present a unique color every vertical blank.
static HRESULT paint(HWND window, int frames) {
  DXGI_SWAP_CHAIN_DESC desc{};
  desc.BufferDesc.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
  desc.SampleDesc.Count = 1;
  desc.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
  desc.BufferCount = 2;
  desc.OutputWindow = window;
  desc.Windowed = TRUE;
  desc.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
  ComPtr<ID3D11Device> dev;
  ComPtr<ID3D11DeviceContext> ctx;
  ComPtr<IDXGISwapChain> chain;
  CHECK(D3D11CreateDeviceAndSwapChain(nullptr, D3D_DRIVER_TYPE_HARDWARE,
                                      nullptr, 0, nullptr, 0, D3D11_SDK_VERSION,
                                      &desc, &chain, &dev, nullptr, &ctx));
  ComPtr<ID3D11Texture2D> buffer;
  CHECK(chain->GetBuffer(0, IID_PPV_ARGS(&buffer)));
  ComPtr<ID3D11RenderTargetView> view;
  CHECK(dev->CreateRenderTargetView(buffer.Get(), nullptr, &view));
  for (int i = -20; i < frames + 4; ++i) {
    int code = i < 0 || i >= frames ? 0 : i + 1;
    float color[] = {float(32 + 12 * (code % 16)) / 255,
                     float(100 + 8 * (code / 16)) / 255, 192.f / 255, 1};
    ctx->ClearRenderTargetView(view.Get(), color);
    CHECK(chain->Present(1, 0));
  }
  return S_OK;
}

API HRESULT calibrate(int count, double *stamps) {
  if (count < 1 || count > 200)
    return E_INVALIDARG;
  HWND h =
      CreateWindowExW(WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                      L"STATIC", L"", WS_POPUP | WS_VISIBLE, origin.x + 200, origin.y + 200, 96, 96,
                      nullptr, nullptr, GetModuleHandle(nullptr), nullptr);
  if (!h)
    return E_FAIL;
  std::atomic<bool> done = false;
  HRESULT status = S_OK, read = S_OK;
  std::thread producer([&] {
    status = paint(h, count);
    done = true;
  });
  while (!done) {
    MSG msg;
    while (PeekMessage(&msg, h, 0, 0, PM_REMOVE)) {
      TranslateMessage(&msg);
      DispatchMessage(&msg);
    }
    double stamp;
    UINT color, n;
    read = sample(origin.x + 248, origin.y + 248, &stamp, &color, &n);
    if (FAILED(read))
      break;
    if (read != S_OK || (color & 255) != 192)
      continue;
    int r = int(color >> 16) - 32, g = int((color >> 8) & 255) - 100;
    if (r < 0 || r > 180 || g < 0 || r % 12 || g % 8)
      continue;
    int index = g / 8 * 16 + r / 12 - 1;
    if (index >= 0 && index < count && !stamps[index])
      stamps[index] = stamp;
  }
  producer.join();
  DestroyWindow(h);
  CHECK(read);
  return status;
}

// Recording of one area of the monitor, used by the chat app. Tiles are kept as hashes, so a
// long scenario fits into memory. Movement, empty rows and numbers are read frame by frame.
constexpr int TILE = 20, READERS = 4, FOUND = 3, REACH = 500, BITS = 16;

struct Area {
  int x, y, width, height;
};
struct Reader {
  double x, cell; // first cell, size of a cell
  int top, bottom;
};
struct Frame {
  double time;
  int merged, shift, blank;
  int number[READERS][FOUND], place[READERS][FOUND];
};

namespace {
std::thread recorder;
std::atomic<bool> recording = false;
std::atomic<HRESULT> recordStatus = S_OK;
std::mutex guard;
Area area, strip;
UINT canvas;
std::vector<Reader> readers;
std::vector<Frame> frames;
std::vector<UINT> tiles, image;
std::vector<float> rows;
int columns, lines;

int channel(UINT color, int shift) { return int(color >> shift & 255); }
int light(UINT color) {
  return channel(color, 0) + channel(color, 8) + channel(color, 16);
}
bool similar(UINT a, UINT b) {
  return abs(channel(a, 0) - channel(b, 0)) < 4 &&
         abs(channel(a, 8) - channel(b, 8)) < 4 &&
         abs(channel(a, 16) - channel(b, 16)) < 4;
}

// The 16 cells of the specification: white, black, 12 bits, parity, white
int readRow(const Reader &r, int y) {
  int value = 0, ones = 0;
  for (int i = 0; i < BITS; i++) {
    int x = int(r.x + r.cell * (i + 0.5));
    int l = light(image[size_t(y) * area.width + x]);
    if (l > 255 && l < 510)
      return -1;
    int bit = l >= 510;
    if ((i == 0 || i == 15) && !bit || i == 1 && bit)
      return -1;
    if (i > 1 && i < 14)
      value |= bit << (i - 2);
    if (i > 1 && i < 15)
      ones += bit;
  }
  return ones % 2 ? -1 : value;
}

// A number counts when three quarters of a cell agree. Numbers are listed from the top.
void readNumbers(const Reader &r, int *number, int *place) {
  int run = 0, last = -1, found = 0, need = int(r.cell * 0.75);
  for (int y = r.top; y < r.bottom && found < FOUND; y++) {
    int value = readRow(r, y);
    run = value >= 0 && value == last ? run + 1 : 1;
    last = value;
    if (value >= 0 && run == need)
      number[found] = value, place[found++] = y;
  }
}

int movement(const std::vector<float> &before, const std::vector<float> &now) {
  int n = int(now.size()), best = 0;
  float least = 1e30f;
  for (int k = 0; k <= min(REACH, n - 100); k++)
    for (int s : {k, -k}) {
      float sum = 0;
      int from = max(0, -s), to = min(n, n - s);
      for (int y = from; y < to; y++)
        sum += fabsf(before[y] - now[y + s]);
      // parts that load change too, so a long way must match clearly better
      sum *= (1 + k / 250.f) / (to - from);
      if (sum < least)
        least = sum, best = s;
    }
  return best;
}

void analyse(Frame &f) {
  for (int row = 0; row < lines; row++)
    for (int column = 0; column < columns; column++) {
      UINT hash = 2166136261u;
      int right = min(area.width, (column + 1) * TILE);
      for (int y = row * TILE; y < min(area.height, (row + 1) * TILE); y++)
        for (int x = column * TILE; x < right; x++)
          hash = (hash ^ (image[size_t(y) * area.width + x] & 0xffffff)) *
                 16777619u;
      tiles.push_back(hash);
    }
  if (strip.height) {
    std::vector<float> now(strip.height);
    int run = 0;
    for (int y = 0; y < strip.height; y++) {
      const UINT *line =
          &image[size_t(strip.y + y) * area.width + strip.x];
      int sum = 0, count = 0;
      bool empty = true;
      for (int x = 0; x < strip.width; x += 4, count++) {
        sum += light(line[x]);
        empty = empty && similar(line[x], canvas);
      }
      now[y] = float(sum) / count;
      run = empty ? run + 1 : 0;
      f.blank = max(f.blank, run);
    }
    if (!rows.empty() && rows != now)
      f.shift = movement(rows, now);
    rows = now;
  }
  for (size_t i = 0; i < readers.size(); i++)
    readNumbers(readers[i], f.number[i], f.place[i]);
}

HRESULT recordFrames() {
  D3D11_TEXTURE2D_DESC d{};
  d.Width = area.width;
  d.Height = area.height;
  d.MipLevels = d.ArraySize = d.SampleDesc.Count = 1;
  d.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
  d.Usage = D3D11_USAGE_STAGING;
  d.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
  ComPtr<ID3D11Texture2D> copy;
  CHECK(device->CreateTexture2D(&d, nullptr, &copy));
  while (recording) {
    DXGI_OUTDUPL_FRAME_INFO info{};
    ComPtr<IDXGIResource> resource;
    HRESULT hr = output->AcquireNextFrame(12, &info, &resource);
    if (hr == DXGI_ERROR_WAIT_TIMEOUT)
      continue;
    CHECK(hr);
    struct Release {
      ~Release() { output->ReleaseFrame(); }
    } release;
    // the first picture has no time when nothing was shown yet
    if (!info.LastPresentTime.QuadPart && !frames.empty())
      continue;
    if (!info.LastPresentTime.QuadPart)
      QueryPerformanceCounter(&info.LastPresentTime);
    ComPtr<ID3D11Texture2D> src;
    CHECK(resource.As(&src));
    UINT x = area.x - origin.x, y = area.y - origin.y;
    D3D11_BOX box{x, y, 0, x + area.width, y + area.height, 1};
    context->CopySubresourceRegion(copy.Get(), 0, 0, 0, 0, src.Get(), 0, &box);
    D3D11_MAPPED_SUBRESOURCE map{};
    CHECK(context->Map(copy.Get(), 0, D3D11_MAP_READ, 0, &map));
    std::lock_guard<std::mutex> lock(guard);
    for (int line = 0; line < area.height; line++)
      memcpy(&image[size_t(line) * area.width],
             static_cast<char *>(map.pData) + size_t(line) * map.RowPitch,
             size_t(area.width) * 4);
    context->Unmap(copy.Get(), 0);
    Frame f{double(info.LastPresentTime.QuadPart) / frequency.QuadPart,
            int(info.AccumulatedFrames) - 1};
    std::fill(f.number[0], f.number[0] + READERS * FOUND, -1);
    analyse(f);
    frames.push_back(f);
  }
  return S_OK;
}
} // namespace

// The strip and the readers are relative to the area
API HRESULT startRecording(const Area *place, const Area *moving, UINT empty,
                           const Reader *cells, int count) {
  if (recording || count > READERS)
    return E_INVALIDARG;
  // a new duplication begins with the whole picture
  output.Reset();
  CHECK(openOutput(origin.x, origin.y));
  area = *place;
  strip = *moving;
  canvas = empty;
  readers.assign(cells, cells + count);
  columns = (area.width + TILE - 1) / TILE;
  lines = (area.height + TILE - 1) / TILE;
  frames.clear();
  tiles.clear();
  rows.clear();
  image.assign(size_t(area.width) * area.height, 0);
  recording = true;
  recorder = std::thread([] {
    SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST);
    recordStatus = recordFrames();
  });
  return S_OK;
}

API HRESULT stopRecording(int *count) {
  recording = false;
  if (recorder.joinable())
    recorder.join();
  *count = int(frames.size());
  return recordStatus;
}

API void readFrames(Frame *target) {
  std::copy(frames.begin(), frames.end(), target);
}

API void readImage(UINT *target) {
  std::lock_guard<std::mutex> lock(guard);
  std::copy(image.begin(), image.end(), target);
}

// For each tile: number of changes and time of the last one between two frames
API void readChanges(int from, int to, int *changes, double *last) {
  size_t n = size_t(columns) * lines;
  for (int i = max(1, from); i < to; i++)
    for (size_t k = 0; k < n; k++)
      if (tiles[i * n + k] != tiles[(i - 1) * n + k])
        changes[k]++, last[k] = frames[i].time;
}

// 1 for each frame in which a tile of the part differs from the frame before
API void readActivity(const Area *part, unsigned char *active) {
  size_t n = size_t(columns) * lines;
  for (size_t i = 1; i < frames.size(); i++)
    for (int row = part->y / TILE; row * TILE < part->y + part->height; row++)
      for (int c = part->x / TILE; c * TILE < part->x + part->width; c++)
        if (tiles[i * n + row * columns + c] !=
            tiles[(i - 1) * n + row * columns + c])
          active[i] = 1;
}
