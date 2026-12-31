import ctypes as c, time
from ctypes import wintypes as w

pdh = c.WinDLL("pdh")
P = c.c_void_p
D = w.DWORD


class Val(c.Structure):
    _fields_ = [("status", D), ("value", c.c_double)]


class Item(c.Structure):
    _fields_ = [("name", c.c_wchar_p), ("v", Val)]


class GPU:
    def __init__(self, pid):
        self.q = P()
        self.c = []
        self.pid = tuple("pid_" + str(i) + "_" for i in pid)
        assert not pdh.PdhOpenQueryW(None, 0, c.byref(self.q))
        for name in ["Dedicated Usage", "Shared Usage", "Total Committed"]:
            h = P()
            assert not pdh.PdhAddEnglishCounterW(
                self.q,
                chr(92) + "GPU Process Memory(*)" + chr(92) + name,
                0,
                c.byref(h),
            )
            self.c.append(h)
        self.engine = P()
        assert not pdh.PdhAddEnglishCounterW(
            self.q,
            chr(92) + "GPU Engine(*)" + chr(92) + "Running Time",
            0,
            c.byref(self.engine),
        )

    def engines(self):
        pdh.PdhCollectQueryData(self.q)
        buf = c.create_string_buffer(4 * 1024 * 1024)
        sz = D(len(buf))
        n = D()
        r = pdh.PdhGetFormattedCounterArrayW(
            self.engine, 0x200, c.byref(sz), c.byref(n), buf
        )
        assert not r, hex(r & 0xFFFFFFFF)
        return {
            i.name: i.v.value
            for i in (Item * n.value).from_buffer(buf)
            if i.name.startswith(self.pid) and i.v.status < 2
        }

    def read(self):
        pdh.PdhCollectQueryData(self.q)
        out = []
        for h in self.c:
            sz = D()
            n = D()
            buf = c.create_string_buffer(65536)
            sz.value = len(buf)
            r = pdh.PdhGetFormattedCounterArrayW(h, 0x200, c.byref(sz), c.byref(n), buf)
            if r:
                raise RuntimeError(hex(r & 0xFFFFFFFF))
            out.append(
                sum(
                    i.v.value
                    for i in (Item * n.value).from_buffer(buf)
                    if i.name.startswith(self.pid) and i.v.status < 2
                )
                / 1048576
            )
        return out

    def __del__(self):
        pdh.PdhCloseQuery(self.q)
