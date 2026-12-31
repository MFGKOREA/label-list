# 파이썬 쪽 시험 덮개 (../hermetic.mjs 와 짝): 바깥 주소로 나가려 하면 막고 '[막음] 주소' 한 줄을 남김 → tools/test_all.mjs 가 그 시험을 실패로 셈
#  collect.py·calendar.py 는 시험 주소(ORDER_API_TEST)를 안 주면 진짜 시트를 부름 → 새 시험이 깜빡해도 닿지 않게
#  쓰는 법: 이 폴더를 PYTHONPATH 에 넣으면 파이썬이 켜질 때 저절로 불러옴 (hermetic.mjs 가 넣어 줌)
import socket
import sys

_look, _conn = socket.getaddrinfo, socket.socket.connect


def _away(host):
    h = host.decode("ascii", "replace") if isinstance(host, bytes) else str(host or "")
    if h in ("", "localhost", "0.0.0.0", "::1") or h.startswith("127."):
        return False
    sys.stderr.write("[막음] %s\n" % h)
    sys.stderr.flush()
    return True


def _getaddrinfo(host, *a, **k):
    if _away(host):
        raise socket.gaierror(socket.EAI_NONAME, "시험 덮개: 바깥 주소(%s)로 나가지 않음" % host)
    return _look(host, *a, **k)


def _connect(self, addr):
    if isinstance(addr, tuple) and _away(addr[0]):
        raise OSError("시험 덮개: 바깥 주소(%s)로 나가지 않음" % (addr[0],))
    return _conn(self, addr)


socket.getaddrinfo, socket.socket.connect = _getaddrinfo, _connect
