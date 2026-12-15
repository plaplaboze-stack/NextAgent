# -*- coding: utf-8 -*-
"""Test read cache in run_agent.execute_actions."""
import os
import shutil
import tempfile

import run_agent

work = tempfile.mkdtemp(prefix="ws_test_")
try:
    # Create test file
    with open(os.path.join(work, "a.txt"), "w", encoding="utf-8") as f:
        f.write("line1\nline2\nline3\n")

    read_lit = "[[" + "READ:a.txt]]"

    # 1. First read - should return content, not CACHE HIT
    run_agent.READ_CACHE.clear()
    run_agent.STATS["reads"] = 0
    run_agent.STATS["read_cache_hits"] = 0

    _, logs1, _, _, _ = run_agent.execute_actions(read_lit, work)
    print("=== RUN 1 (first read) ===")
    print(logs1[:300])
    assert "CACHE HIT" not in logs1, "1st read should NOT be CACHE HIT"
    assert "line1" in logs1, "1st read must contain content"
    assert run_agent.STATS["reads"] == 1
    assert run_agent.STATS["read_cache_hits"] == 0

    # 2. Second read of the same - CACHE HIT
    _, logs2, _, _, _ = run_agent.execute_actions(read_lit, work)
    print("\n=== RUN 2 (second read, should be CACHE HIT) ===")
    print(logs2[:300])
    assert "CACHE HIT" in logs2, "2nd read should be CACHE HIT"
    assert "line1" not in logs2, "2nd read should NOT contain content (cached)"
    assert run_agent.STATS["reads"] == 2
    assert run_agent.STATS["read_cache_hits"] == 1
    print("\n[OK] CACHE HIT works")

    # 3. File modification - cache invalidated
    import time
    time.sleep(0.01)
    with open(os.path.join(work, "a.txt"), "a", encoding="utf-8") as f:
        f.write("line4_new\n")
    _, logs3, _, _, _ = run_agent.execute_actions(read_lit, work)
    print("\n=== RUN 3 (after modification, should return content) ===")
    print(logs3[:300])
    assert "CACHE HIT" not in logs3, "after modification should NOT be CACHE HIT"
    assert "line4_new" in logs3, "after modification must contain new content"
    print("[OK] Cache invalidated after file change")

    # 4. Sprawdz STATS
    print("\nSTATS:", run_agent.STATS)
    assert run_agent.STATS["chars_sent"] > 0
    print("[OK] STATS works")

    # 5. Sprawdz istnienie stalych konfiguracyjnych
    assert hasattr(run_agent, "RUN_TIMEOUT_SEC")
    assert hasattr(run_agent, "AUTO_VISION_MAX")
    assert hasattr(run_agent, "READ_CACHE")
    print("[OK] config constants present")

    # 6. Check whether the screenshot BUGFIX is in the code
    with open("run_agent.py", encoding="utf-8-sig") as f:
        s = f.read()
    assert "shot.save(out_path)" in s, "mss fix missing"
    assert "sct.shot(mon=1" not in s, "old mss.shot still present"
    print("[OK] screenshot mss BUGFIX present")

    # 7. Sprawdz komendy w main()
    for cmd in ("/timeout", "/autovision", "/stats", "/cacheclear"):
        assert cmd in s, f"missing command {cmd}"
    print("[OK] new commands present")

    print("\nALL TESTS PASSED")
finally:
    shutil.rmtree(work, ignore_errors=True)
