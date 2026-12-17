#!/bin/bash

set -euo pipefail

# work in the directory of this script, whatever the caller's cwd is
cd "$(dirname "$0")"

PREFIX="/opt/gphoto2"

sudo apt update
sudo apt install -y libpopt-dev libcdk5-dev libreadline-dev libreadline8 \
  libncurses-dev libncurses5-dev libncurses5

rm -fr gphoto2-webapi
git clone https://github.com/thorsten-l/gphoto2-webapi.git
cd gphoto2-webapi
autoreconf --install --symlink
export LD_LIBRARY_PATH=$PREFIX/lib
export CFLAGS="-I$PREFIX/include"
export LDFLAGS="-L$PREFIX/lib -R$PREFIX/lib"
./configure --prefix=$PREFIX
make
make install
