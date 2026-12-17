#!/bin/bash

# restart loop for gphoto2-webapi (Debian, /opt/gphoto2)
# no "set -e": the loop is meant to survive a server that exits

PREFIX="/opt/gphoto2"

while true
do
  "$PREFIX/bin/gphoto2-webapi" --keep --server || true
  # keep the CPU from spinning when the binary is missing or crashes at once
  sleep 2
done
