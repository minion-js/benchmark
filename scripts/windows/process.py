"""Start a program in a job that ends with the driver, and read its memory."""

import ctypes as c
from ctypes import wintypes as wt
import uuid

import win32api
import win32job as job
import win32process as proc


class Memory(c.Structure):
    _fields_ = [("cb", wt.DWORD), ("faults", wt.DWORD)] + [
        (f"v{i}", c.c_size_t) for i in range(11)
    ]


def launch(exe, si, inherit=False, env=None):
    h, th, pid, _ = proc.CreateProcess(
        str(exe),
        chr(34) + str(exe) + chr(34),
        None,
        None,
        inherit,
        4 | (0x400 if env else 0),  # CREATE_SUSPENDED | CREATE_UNICODE_ENVIRONMENT
        env,
        str(exe.parent),
        si,
    )
    j = job.CreateJobObject(None, uuid.uuid4().hex)
    info = job.QueryInformationJobObject(j, 9)
    info["BasicLimitInformation"]["LimitFlags"] |= 0x2000
    job.SetInformationJobObject(j, 9, info)
    job.AssignProcessToJobObject(j, h)
    proc.ResumeThread(th)
    return j, pid


def memory(pid):
    """Private working set and private bytes"""
    m = Memory()
    m.cb = c.sizeof(m)
    handle = win32api.OpenProcess(0x410, False, pid)
    assert c.windll.psapi.GetProcessMemoryInfo(wt.HANDLE(int(handle)), c.byref(m), m.cb)
    return m.v9, m.v8
