#!/bin/bash
cd "$(dirname "$0")/../../../"apps/web
for f in e2e/*.mjs; do s=$(basename $f .mjs)
  mkdir -p ${OUT:-/tmp/doc-shots}/web-flows/$s
  WEB_URL=http://localhost:3002 API_URL=http://localhost:3000 SHOTS_DIR=${OUT:-/tmp/doc-shots}/web-flows/$s timeout 400 node $f > ${OUT:-/tmp/doc-shots}/web-flows/$s/log.txt 2>&1
  echo "$s exit $?" >> ${OUT:-/tmp/doc-shots}/web-e2e.log
done
echo ALLDONE >> ${OUT:-/tmp/doc-shots}/web-e2e.log
