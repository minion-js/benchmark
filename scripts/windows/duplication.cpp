#include <atomic>
#include <d3d11.h>
#include <dxgi1_2.h>
#include <thread>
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
