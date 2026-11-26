"""Descarga explícita del catálogo público de GMP; nunca accede a una base de datos."""

import argparse
import concurrent.futures
import html
import json
import re
import time
from datetime import UTC, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen

BASE = "http://www.gonzalomartinez.com.uy/bc/"
OUTPUT = Path("output/legacy-import")


def open_public_url(url):
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or parsed.hostname not in (
        "www.gonzalomartinez.com.uy",
        "www.sasua.net",
    ):
        raise ValueError("Solo se admiten las páginas públicas de GMP y su servidor de fotos")
    request = Request(url, headers={"User-Agent": "GMP website migration"})  # noqa: S310 - esquema y host verificados arriba
    return urlopen(request, timeout=30)  # noqa: S310 - esquema y host verificados arriba


def fetch(url):
    for attempt in range(3):
        try:
            with open_public_url(url) as response:
                body = response.read()
                charset = response.headers.get_content_charset() or "cp1252"
                try:
                    return body.decode(charset)
                except UnicodeDecodeError:
                    return body.decode("cp1252")
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1)


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
        if tag in ("br", "tr", "p", "div"):
            self.parts.append("\n")
        if tag in ("td", "th"):
            self.parts.append(" | ")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1
        if tag in ("tr", "p", "div"):
            self.parts.append("\n")

    def handle_data(self, value):
        if not self.skip:
            self.parts.append(value)

    def result(self):
        return "\n".join(
            line
            for line in (
                re.sub(r"\s+", " ", line).strip(" |") for line in "".join(self.parts).splitlines()
            )
            if line
        )


def text(body):
    parser = Text()
    parser.feed(body)
    return parser.result()


def download_listing(entry):
    operation, reference = entry
    source = BASE + f"ref.asp?op={operation}&id=189&ref={reference}"
    frame = fetch(source)
    index = html.unescape(
        re.search(r'<frame\b[^>]*name="findex"[^>]*src="([^"]+)"', frame, re.I)[1]
    )
    menu = fetch(urljoin(BASE, index))
    detail_url = urljoin(
        BASE, html.unescape(re.search(r'href="(inmueble\.asp[^\"]+)"', menu, re.I)[1])
    )
    detail = fetch(detail_url)
    gallery_url = (
        BASE + f"todaslasfotos_plus_bd_grandes_360.asp?idi=&ref={reference}&op={operation}&id=189"
    )
    gallery = fetch(gallery_url)
    pictures = re.findall(r"<picture>(.*?)</picture>", gallery, re.S | re.I)
    photos = []
    for picture in pictures:
        candidates = re.findall(r'(?:srcset|src)="(https?://[^\"]+\.jpg)"', picture, re.I)
        if not candidates:
            raise RuntimeError(f"Fotografía sin URL reconocible en {reference}: {picture[:400]}")
        photos.append(candidates[0])
    for suffix, body in [
        ("frame", frame),
        ("menu", menu),
        ("detail", detail),
        ("gallery", gallery),
    ]:
        (OUTPUT / f"{reference}-{suffix}.html").write_text(body, encoding="utf-8")
    plain = text(detail)
    (OUTPUT / f"{reference}.txt").write_text(plain, encoding="utf-8")
    return {
        "reference": reference,
        "operationCode": operation,
        "sourceUrl": source,
        "detailUrl": detail_url,
        "photos": photos,
        "text": plain,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--write-catalog",
        action="store_true",
        help="Guardar JSON y todas las fotografías en el frontend",
    )
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    index = fetch(BASE + "menu_horizontal_10prop.asp?idinmobiliaria=189")
    (OUTPUT / "index.html").write_text(index, encoding="utf-8")
    entries = list(
        dict.fromkeys(re.findall(r'href="ref\.asp\?op=([AV])&id=189&ref=([^\"&]+)', index, re.I))
    )
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        records = list(executor.map(download_listing, entries))
    (OUTPUT / "records.json").write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    if args.write_catalog:
        write_catalog(index, records)
    else:
        for record in records:
            print(json.dumps(record, ensure_ascii=False))


TITLES = {
    "189CACTN": "Chalet familiar con patio y amplio terreno",
    "189CAQ": "Casa en PH con gran fondo en el centro",
    "189CALD": "Casa de tres dormitorios con parrillero",
    "189CH24": "24 hectáreas sobre Ruta 8 en Pando",
    "189CAGC": "Casa de altos con cocina renovada",
    "189CAGJL": "Chalet con jardín, cochera y barbacoa",
    "189CAFce": "Casa y dos apartamentos en un padrón",
    "189APRAH2": "Apartamento de dos dormitorios en el centro",
    "189CAGV": "Residencia sobre avenida con gran terreno",
}


def write_catalog(index, records):
    summaries = {}
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", index, re.S | re.I):
        ref = re.search(r'href="ref\.asp\?op=[AV]&id=189&ref=([^\"&]+)', row, re.I)
        description = re.search(r"<font\b[^>]*>(.*?)</font>", row, re.S | re.I)
        if ref and description:
            summaries.setdefault(ref[1], text(description[1]))
    imported = datetime.now(UTC).isoformat(timespec="seconds")
    properties = []
    assets = []
    for record in records:
        reference = record["reference"]
        fields = {}
        details = []
        section = ""
        for line in record["text"].splitlines():
            parts = [
                part.strip()
                for part in line.split("|")
                if part.strip() and part.strip() not in ("»", "•", "·")
            ]
            if len(parts) >= 2:
                label, value = parts[-2:]
                fields.setdefault(label, value)
                details.append({"section": section, "label": label, "value": value})
            elif "|" in line and parts:
                details.append({"section": section, "label": section, "value": parts[0]})
            elif line.isupper():
                section = line

        def number(label):
            value = fields.get(label)
            match = re.search(r"[\d.]+", value or "")
            return int(match[0].replace(".", "")) if match else None

        price_label = "PRECIO" if record["operationCode"] == "V" else "MENSUALIDAD"
        price = number(price_label)
        currency = "USD" if "US$" in fields.get(price_label, "") else "UYU"
        kind = (
            "Terreno"
            if "pag=chacra" in record["detailUrl"]
            else "Apartamento"
            if "pag=apartamento" in record["detailUrl"]
            else "Casa"
        )
        area = number("SUPERFICIE EDIFICADA")
        if kind == "Terreno":
            area = (
                number("SUPERFICIE") * 10000
            )  # La fuente expresa la superficie de la chacra en hectáreas.
        images = []
        for i, url in enumerate(record["photos"], 1):
            path = f"/images/properties/{reference}/{i:02}.jpg"
            images.append(path)
            assets.append((url, Path("frontend/public") / path.lstrip("/")))
        if not images:
            raise RuntimeError(f"No se encontraron fotografías para {reference}")
        properties.append(
            {
                "id": reference,
                "reference": reference,
                "title": TITLES[reference],
                "location": "Pando, Canelones" if kind == "Terreno" else "La Paz, Canelones",
                "operation": "Venta" if record["operationCode"] == "V" else "Alquiler",
                "kind": kind,
                "price": price,
                "currency": currency,
                "bedrooms": number("DORMITORIOS")
                if kind != "Terreno"
                else number("DORMITORIOS VIVIENDA PRINCIPAL"),
                "bathrooms": number("BAÑOS"),
                "area": area,
                "landArea": number("SUPERFICIE TERRENO") if kind != "Terreno" else area,
                "areaLabel": "Terreno" if kind == "Terreno" else "Superficie edificada",
                "description": summaries[reference],
                "image": images[0],
                "images": images,
                "published": True,
                "sourceUrl": record["sourceUrl"],
                "sourceDetailUrl": record["detailUrl"],
                "importedAt": imported,
                "sourceDetails": details,
                "sourceText": record["text"],
                "sourceImageUrls": record["photos"],
            }
        )

    def asset(entry):
        url, destination = entry
        destination.parent.mkdir(parents=True, exist_ok=True)
        from io import BytesIO

        from PIL import Image

        with open_public_url(url) as response:
            body = response.read()
        with Image.open(BytesIO(body)) as picture:
            picture.verify()
        destination.write_bytes(body)
        return len(body)

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
        sizes = list(executor.map(asset, assets))
    destination = Path("frontend/src/data/properties.json")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(
        json.dumps(properties, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "properties": len(properties),
                "photos": len(assets),
                "bytes": sum(sizes),
                "listings": [
                    {
                        "id": p["id"],
                        "price": p["price"],
                        "currency": p["currency"],
                        "bedrooms": p["bedrooms"],
                        "bathrooms": p["bathrooms"],
                        "area": p["area"],
                        "photos": len(p["images"]),
                    }
                    for p in properties
                ],
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
