"""URL / 文件安全校验工具（SSRF 防护等）。"""

import ipaddress
import socket
from urllib.parse import urlparse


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
    if host.endswith((".local", ".localhost")) or host == "localhost":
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
            if not ipaddress.ip_address(address[4][0]).is_global:
                return True
        except ValueError:
            return True
    return False
