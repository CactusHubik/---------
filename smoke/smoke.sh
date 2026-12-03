#!/bin/sh
set -e
BASE="http://web"; fail=0
check() { eval "$2" >/dev/null 2>&1 && echo "[OK]   $1" || { echo "[FAIL] $1"; fail=1; }; }

check "Главная 200"           "curl -fsS $BASE/ -o /dev/null"
check "CSS доступен"          "curl -fsS $BASE/style.css -o /dev/null"
check "JS доступен"           "curl -fsS $BASE/app.js -o /dev/null"
check "API /events непуст"    "curl -fsS $BASE/api/events | jq -e 'length>0'"
check "Связь events→categories" "curl -fsS $BASE/api/events | jq -e '.[0].categoryId' && curl -fsS $BASE/api/categories/1 | jq -e '.id==1'"

CODE=$(curl -s -o /dev/null -w "%{http_code}" $BASE/api/nonexistent)
[ "$CODE" = "404" ] && echo "[OK]   404 для несуществующего" || { echo "[FAIL] ждали 404, получили $CODE"; fail=1; }
exit $fail