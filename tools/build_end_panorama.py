"""Build the optional global Bedrock menu pack from the AT resource pack."""
import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

RP = Path(__file__).resolve().parents[1] / "RP"
MANIFEST = {
    "format_version": 2,
    "header": {
        "name": "Ascendant Technology • End Panorama",
        "description": "Six landscapes of the End | Dorios Studios",
        "uuid": "c9f945c7-8b86-424b-a232-c6755da4e48c",
        "version": [1, 0, 0],
        "min_engine_version": [1, 21, 130],
    },
    "modules": [{
        "type": "resources",
        "uuid": "de7a19d3-5741-49ea-8746-ff7a65436da7",
        "version": [1, 0, 0],
    }],
}


def build(output):
    files = ["pack_icon.png"]
    for index in range(6):
        files.extend([f"textures/ui/panorama_{index}.png",
                      f"textures/ui/panoramahdr_{index}.hdr"])
    for name in files:
        if not (RP / name).is_file():
            raise FileNotFoundError(RP / name)
    with ZipFile(output, "w", compression=ZIP_DEFLATED) as pack:
        pack.writestr("manifest.json", json.dumps(MANIFEST, indent=4))
        for name in files:
            pack.write(RP / name, name)
    with ZipFile(output) as pack:
        if pack.testzip() or set(pack.namelist()) != {"manifest.json", *files}:
            raise ValueError("Invalid panorama archive")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="Destination .mcpack file")
    build(parser.parse_args().output)
