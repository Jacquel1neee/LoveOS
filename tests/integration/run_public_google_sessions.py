#!/usr/bin/env python3
"""Local-only actual session_user regression. Never connect to hosted databases."""
from pathlib import Path
import re
import subprocess
import sys
import os

ROOT = Path(__file__).resolve().parents[2]
CONTAINER = 'supabase_db_LoveOS'
EXPECTED = 33

def check(ok, message):
    if not ok:
        raise RuntimeError(message)

def validate_tap(raw):
    # psql returns zero for failed pgTAP assertions, so validate TAP explicitly.
    lines = [line.strip() for line in raw.splitlines()]
    plans = [line for line in lines if re.fullmatch(r'1\.\.\d+', line)]
    tests = [line for line in lines if re.match(r'^(?:not )?ok\s+\d+\b', line)]
    for line in lines:
        if line in tests or line in plans or line.startswith('#'):
            print(line, flush=True)
    check(plans == [f'1..{EXPECTED}'], 'Unexpected TAP plan in actual-session test')
    check(len(tests) == EXPECTED, 'Actual-session test did not execute every assertion')
    for i, line in enumerate(tests, 1):
        check(re.match(rf'^ok\s+{i}\b', line) is not None and not re.search(r'#\s*(?:SKIP|TODO)\b', line, re.I), 'Actual-session test failed or was skipped: '+line)
    check(not any(re.match(r'^Bail out!', line, re.I) for line in lines), 'TAP bailed out')

def main():
    os.chdir(ROOT)
    # This is the existing local LoveOS stack, not a URL or remote project.
    port = subprocess.check_output(['docker','port',CONTAINER,'5432/tcp'], text=True).splitlines()
    check(port and all(re.fullmatch(r'(?:127\.0\.0\.1|0\.0\.0\.0|\[::\]|\[::1\]|::|::1):54322', p.strip()) for p in port), 'Expected local LoveOS database container on port 54322')
    # Use the existing container's administrator solely to establish the real
    # authenticator session identity. Do not alter roles, passwords or grants.
    cmd = ['docker','exec','-i',CONTAINER,'sh','-c', 'export PGPASSWORD="${POSTGRES_PASSWORD:-}"; exec psql -X -qAt -w -v ON_ERROR_STOP=1 -U supabase_admin -d postgres "$@"', 'loveos-local-test']
    result = subprocess.run(cmd+['-c', "select session_user || ':' || rolsuper::text from pg_roles where rolname=session_user;"], text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30)
    if result.returncode:
        print(result.stderr, file=sys.stderr)
    check(result.returncode==0 and result.stdout.strip()=='supabase_admin:true', 'Local administrator is not available; cannot run real session-user tests. No role changes made.')
    sql = (ROOT/'tests/integration/public_google_verified_sessions.sql').read_text()
    check(sql.startswith('begin;') and sql.rstrip().endswith('rollback;'), 'Test must be transaction-scoped')
    result = subprocess.run(cmd, input=sql, text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120)
    if result.stderr:
        print(result.stderr, file=sys.stderr)
    check(result.returncode==0, 'Local real-session SQL failed; transaction rolled back on disconnect')
    validate_tap(result.stdout)
    print(f'PASS: {EXPECTED} real session-user authorization assertions (local only).')

if __name__=='__main__':
    try:
        main()
    except (RuntimeError, OSError, subprocess.SubprocessError) as exc:
        print('STOP:', exc, file=sys.stderr)
        sys.exit(1)
