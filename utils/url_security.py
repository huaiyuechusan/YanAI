from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse

_FORBIDDEN_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata",
    "metadata.google.internal",
    "instance-data",
    "ip6-localhost",
    "ip6-loopback",
}

_FORBIDDEN_SUFFIXES = (
    ".localhost",
    ".local",
    ".internal",
    ".home.arpa",
    ".arpa",
    ".lan",
    ".home",
    ".localdomain",
)


def is_public_ip(ip_text: str) -> bool:
    try:
        ip = ipaddress.ip_address(str(ip_text or "").strip())
    except ValueError:
        return False
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    return bool(
        ip.is_global
        and not (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_multicast
            or ip.is_reserved
            or ip.is_unspecified
        )
    )


def validate_public_http_url(
    raw_url: str,
    *,
    resolve_dns: bool = False,
    field_name: str = "url",
    forbid_query_or_fragment: bool = False,
    forbid_userinfo: bool = True,
) -> str:
    url = str(raw_url or "").strip()
    if not url:
        raise ValueError(f"{field_name} is required")
    if any(ch in url for ch in ("\r", "\n", "\x00")):
        raise ValueError(f"{field_name} is invalid")

    parsed = urlparse(url)
    scheme = (parsed.scheme or "").lower()
    if scheme not in {"http", "https"} or not parsed.netloc or not parsed.hostname:
        raise ValueError(f"{field_name} must be a valid http or https URL")
    if forbid_userinfo and (parsed.username is not None or parsed.password is not None):
        raise ValueError(f"{field_name} must not contain embedded credentials")
    if forbid_query_or_fragment and (parsed.query or parsed.fragment):
        raise ValueError(f"{field_name} must not contain query parameters or fragments")

    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError(f"{field_name} has an invalid port") from exc

    hostname = parsed.hostname.strip().rstrip(".").lower()
    if not hostname:
        raise ValueError(f"{field_name} host is invalid")
    if hostname in _FORBIDDEN_HOSTNAMES or any(hostname.endswith(suffix) for suffix in _FORBIDDEN_SUFFIXES):
        raise ValueError(f"{field_name} must not target a local or internal host")

    is_ip_literal = False
    try:
        ipaddress.ip_address(hostname)
        is_ip_literal = True
    except ValueError:
        is_ip_literal = False

    if is_ip_literal:
        if not is_public_ip(hostname):
            raise ValueError(f"{field_name} must not target a private or restricted IP address")
        return url

    if "." not in hostname:
        raise ValueError(f"{field_name} must use a public domain name")

    if resolve_dns:
        target_port = port or (443 if scheme == "https" else 80)
        try:
            addr_infos = socket.getaddrinfo(hostname, target_port, type=socket.SOCK_STREAM)
        except OSError as exc:
            raise ValueError(f"{field_name} host could not be resolved") from exc

        resolved_ips = {
            str(info[4][0])
            for info in addr_infos
            if info and len(info) >= 5 and info[4]
        }
        if not resolved_ips:
            raise ValueError(f"{field_name} host could not be resolved")
        for addr in resolved_ips:
            if not is_public_ip(addr):
                raise ValueError(f"{field_name} resolves to a private or restricted IP address")

    return url
