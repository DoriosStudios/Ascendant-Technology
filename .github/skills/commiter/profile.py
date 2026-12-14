"""Select a message style without printing the Git email or changing config."""

import hashlib
import re
import subprocess


KAUZIIN = {
    "7bede575acea9ec3b3eae4dc2a026b398827b2130b45d830635c59ba94638afd",
    "8850cfe3a3f9130590614bea52968ae2d46800a2c9320823f3fa27218f749bc3",
}


def profile():
    try:
        identity = subprocess.check_output(
            ["git", "var", "GIT_COMMITTER_IDENT"], stderr=subprocess.DEVNULL
        )
    except (OSError, subprocess.CalledProcessError):
        return "unknown"
    match = re.search(rb"<([^<>]+)> [0-9]+ [+-][0-9]{4}$", identity.strip())
    if match:
        fingerprint = hashlib.sha256(match[1].strip().lower()).hexdigest()
        if fingerprint in KAUZIIN:
            return "Kauziin"
    return "unknown"


if __name__ == "__main__":
    print(profile())
