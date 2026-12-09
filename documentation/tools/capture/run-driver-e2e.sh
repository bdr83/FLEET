#!/bin/bash
cd "$(dirname "$0")/../../../"apps/driver
for s in driver_web driver_concrete driver_staffing driver_internal driver_distribution driver_english driver_school driver_taxi driver_shuttle driver_rental driver_service driver_waste; do
  mkdir -p ${OUT:-/tmp/doc-shots}/driver-flows/$s
  SHOTS_DIR=${OUT:-/tmp/doc-shots}/driver-flows/$s timeout 300 node e2e/$s.mjs > ${OUT:-/tmp/doc-shots}/driver-flows/$s/log.txt 2>&1
  echo "$s exit $?" >> ${OUT:-/tmp/doc-shots}/driver-e2e.log
done
echo ALLDONE >> ${OUT:-/tmp/doc-shots}/driver-e2e.log
