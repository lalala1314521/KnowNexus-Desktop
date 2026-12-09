"""URL / 文件安全校验工具（SSRF 防护等）。"""

import ipaddress
import socket
from urllib.parse import urlparse


_FAKE_IP_TUN_NET = ipaddress.ip_network("198.18.0.0/15")
_INTERNAL_TLDS = (".local", ".localhost", ".internal", ".lan", ".home", ".arpa")


def _is_tun_fake_ip(ip: ipaddress.IPv4Address | ipaddress.IPv6Address, host: str) -> bool:
    """桌面端 TUN 代理（Clash / Mihomo / Sing-box）常将公网域名映射到 198.18.0.0/15 虚拟地址。
    仅对含公开后缀的域名放行该段，字面 IP 与所有内网/回环/元数据段仍严格禁止。
    """
    return (
        isinstance(ip, ipaddress.IPv4Address)
        and ip in _FAKE_IP_TUN_NET
        and "." in host
        and not host.endswith(_INTERNAL_TLDS)
    )


def is_internal_url(url: str) -> bool:
    """拒绝非 HTTP(S)、凭据 URL、内网字面地址及解析到非公网 IP 的主机。"""
    try:
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower().rstrip(".")
        port = parsed.port
    except (TypeError, ValueError):
        return True
    if (parsed.scheme.lower() not in {"http", "https"} or not host
            or parsed.username is not None or parsed.password is not None):
        return True
    if host.endswith(_INTERNAL_TLDS) or host == "localhost":
        return True
    try:
        ip = ipaddress.ip_address(host)
        return not ip.is_global
    except ValueError:
        pass
    try:
        addresses = socket.getaddrinfo(
            host,
            port or (443 if parsed.scheme == "https" else 80),
            type=socket.SOCK_STREAM,
        )
    except OSError:
        # 无法解析的域名不应交给带代理/重定向能力的 HTTP 客户端猜测处理。
        return True
    if not addresses:
        return True
    for address in addresses:
        try:
            resolved_ip = ipaddress.ip_address(address[4][0])
            if not resolved_ip.is_global and not _is_tun_fake_ip(resolved_ip, host):
                return True
        except ValueError:
            return True
    return False
