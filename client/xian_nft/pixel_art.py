"""Image files as the pixel art an XSC-0005 collection stores."""

from __future__ import annotations

from dataclasses import dataclass
from math import gcd
from pathlib import Path

from PIL import Image, ImageSequence

PIXEL_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-"
FILE_FORMATS = ("PNG", "GIF", "WEBP")
# What `mint_pixel_grid` accepts. Checked here too, before a large picture is read.
MAX_SIDE = 512
MAX_FRAMES = 64
MAX_PIXELS = 100_000


@dataclass(frozen=True)
class PixelArt:
    """The artwork arguments of `mint_pixel_grid`."""

    palette: str
    width: int
    height: int
    frame_count: int
    frame_delay_ms: int
    pixels: str

    @classmethod
    def from_image(
        cls, source: str | Path | Image.Image, frame_delay_ms: int | None = None
    ) -> PixelArt:
        """Read a picture or animation exactly, at its smallest size without loss.

        `frame_delay_ms` replaces the delay of an animation. A still picture has none.
        """
        if not isinstance(source, Image.Image):
            with Image.open(source, formats=FILE_FORMATS) as image:
                return cls.from_image(image, frame_delay_ms)

        frame_count = getattr(source, "n_frames", 1)
        if frame_count > MAX_FRAMES:
            raise ValueError(f"The animation has {frame_count} frames. It can have {MAX_FRAMES}.")
        frames, delays = [], []
        for frame in ImageSequence.Iterator(source):
            frames.append(_with_one_invisible_color(frame.convert("RGBA")))
            delays.append(round(frame.info.get("duration", 0)))

        frames = _at_smallest_size(frames)
        width, height = frames[0].size
        _require_storable(width, height, frame_count)
        palette, pixels = _indexed(frames)
        if frame_count == 1:
            delay = 0
        else:
            delay = frame_delay_ms or _common_delay(delays)
        return cls(palette, width, height, frame_count, delay, pixels)


def _with_one_invisible_color(image: Image.Image) -> Image.Image:
    """Programs leave any color below invisible pixels, which would fill the palette."""
    visible = image.getchannel("A").point(lambda opacity: 255 if opacity else 0)
    clean = Image.new("RGBA", image.size)
    clean.paste(image, mask=visible)
    return clean


def _at_smallest_size(frames: list[Image.Image]) -> list[Image.Image]:
    """Undo enlarging: pixel art is often exported with blocks of equal pixels."""
    width, height = frames[0].size
    block = gcd(width, height)
    for frame in frames:
        block = gcd(block, *_changing_rows(frame))
        block = gcd(block, *_changing_rows(frame.transpose(Image.Transpose.TRANSPOSE)))
    size = (width // block, height // block)
    return [frame.resize(size, Image.Resampling.NEAREST) for frame in frames]


def _changing_rows(image: Image.Image) -> list[int]:
    """The rows that differ from the row above them."""
    data, stride = image.tobytes(), image.width * 4
    rows = [data[start : start + stride] for start in range(0, len(data), stride)]
    return [index for index in range(1, len(rows)) if rows[index] != rows[index - 1]]


def _require_storable(width: int, height: int, frame_count: int) -> None:
    if max(width, height) > MAX_SIDE:
        raise ValueError(f"The picture is {width}x{height}. A side can have {MAX_SIDE} pixels.")
    pixels = width * height * frame_count
    if pixels > MAX_PIXELS:
        raise ValueError(
            f"The artwork has {pixels:,} pixels in all frames. It can have {MAX_PIXELS:,}."
        )


def _indexed(frames: list[Image.Image]) -> tuple[str, str]:
    """The palette, in order of appearance, and one character per pixel."""
    data = b"".join(frame.tobytes() for frame in frames).hex()
    colors = [data[start : start + 8] for start in range(0, len(data), 8)]
    palette = list(dict.fromkeys(colors))
    if len(palette) > len(PIXEL_ALPHABET):
        raise ValueError(
            f"The artwork has {len(palette):,} colors. Pixel art can have at most "
            f"{len(PIXEL_ALPHABET)}. Photos have far more."
        )
    characters = dict(zip(palette, PIXEL_ALPHABET))
    return "".join(palette), "".join(characters[color] for color in colors)


def _common_delay(delays: list[int]) -> int:
    if len(set(delays)) > 1 or not delays[0]:
        shown = ", ".join(str(delay) for delay in dict.fromkeys(delays))
        raise ValueError(
            f"The frames are shown for {shown} ms. An NFT has one delay for all frames, "
            "so choose a frame delay."
        )
    return delays[0]
