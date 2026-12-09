# SPDX-License-Identifier: Apache-2.0
# Copyright (C) 2026 permails <logo@permails.com>

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-frpcox
PKG_VERSION:=1.26.12
PKG_RELEASE:=1

PKG_MAINTAINER:=permails <logo@permails.com>
PKG_LICENSE:=Apache-2.0

LUCI_TITLE:=LuCI Support for FRPCox
LUCI_DESCRIPTION:=Web interface for managing FRPCox tunnels and settings.
LUCI_DEPENDS:=+luci-base +frpc
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
