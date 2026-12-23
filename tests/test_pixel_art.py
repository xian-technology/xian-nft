"""Image files become pixel art without losing or inventing a pixel."""

import pytest
from PIL import Image
from xian_nft import PixelArt

RED, GREEN, CLEAR = (255, 0, 0, 255), (0, 255, 0, 255), (0, 0, 0, 0)


def picture(*rows, mode="RGBA"):
    image = Image.new("RGBA", (len(rows[0]), len(rows)))
    image.putdata([color for row in rows for color in row])
    return image.convert(mode)


def enlarged(image, factor):
    return image.resize((image.width * factor, image.height * factor), Image.Resampling.NEAREST)


CORNER = picture((RED, CLEAR, RED), (GREEN, RED, RED))


def test_reads_colors_and_pixels_row_by_row():
    assert PixelArt.from_image(CORNER) == PixelArt(
        palette="ff0000ff0000000000ff00ff",
        width=3,
        height=2,
        frame_count=1,
        frame_delay_ms=0,
        pixels="010200",
    )


@pytest.mark.parametrize("suffix", ["png", "webp"])
def test_reads_a_file(tmp_path, suffix):
    path = tmp_path / f"art.{suffix}"
    CORNER.save(path, lossless=True)
    assert PixelArt.from_image(path) == PixelArt.from_image(CORNER)


@pytest.mark.parametrize("factor", [2, 7, 100])
def test_finds_the_real_pixels_of_an_enlarged_picture(factor):
    assert PixelArt.from_image(enlarged(CORNER, factor)) == PixelArt.from_image(CORNER)


def test_keeps_a_picture_whose_blocks_do_not_line_up():
    shifted = picture((RED, GREEN, GREEN, RED), (RED, GREEN, GREEN, RED))
    assert PixelArt.from_image(shifted).pixels == "01100110"


def test_invisible_pixels_are_one_color_whatever_lies_below_them():
    art = PixelArt.from_image(picture(((255, 255, 255, 0), (1, 2, 3, 0), (1, 2, 3, 128))))
    assert art.palette == "0000000001020380"
    assert art.pixels == "001"


def animation(path, *durations):
    frames = [CORNER, CORNER.transpose(Image.Transpose.FLIP_LEFT_RIGHT), CORNER.rotate(180)]
    # Without this, invisible pixels of a GIF show the frame before.
    options = {"disposal": 2} if path.suffix == ".gif" else {}
    frames[0].save(
        path, save_all=True, append_images=frames[1:], duration=list(durations), **options
    )
    return path


@pytest.mark.parametrize("suffix", ["png", "gif"])
def test_reads_every_frame_of_an_animation(tmp_path, suffix):
    art = PixelArt.from_image(animation(tmp_path / f"art.{suffix}", 120, 120, 120))
    assert (art.width, art.height, art.frame_count, art.frame_delay_ms) == (3, 2, 3, 120)
    assert art.pixels == "010200" + "010002" + "002010"


def test_an_animation_has_one_delay(tmp_path):
    path = animation(tmp_path / "art.png", 100, 500, 100)
    with pytest.raises(ValueError, match="100, 500 ms.*frame delay"):
        PixelArt.from_image(path)
    assert PixelArt.from_image(path, frame_delay_ms=200).frame_delay_ms == 200


def test_an_animation_without_a_delay_needs_one(tmp_path):
    path = animation(tmp_path / "art.png", 0, 0, 0)
    with pytest.raises(ValueError, match="frame delay"):
        PixelArt.from_image(path)


def test_an_animation_that_names_no_delay_needs_one(tmp_path):
    path = tmp_path / "art.gif"
    CORNER.save(path, save_all=True, append_images=[CORNER.rotate(180)])
    with pytest.raises(ValueError, match="frame delay"):
        PixelArt.from_image(path)


@pytest.mark.parametrize("suffix", ["tiff", "bmp", "pdf"])
def test_opens_only_the_formats_it_promises(tmp_path, suffix):
    path = tmp_path / f"art.{suffix}"
    CORNER.convert("RGB").save(path)
    with pytest.raises(OSError, match="cannot identify image file"):
        PixelArt.from_image(path)


def test_a_still_picture_ignores_a_frame_delay():
    assert PixelArt.from_image(CORNER, frame_delay_ms=200).frame_delay_ms == 0


def gradient(count):
    return picture([(index, 0, 0, 255) for index in range(count)])


def test_takes_64_colors_and_no_more():
    art = PixelArt.from_image(gradient(64))
    assert art.pixels.endswith("_-")
    assert len(art.palette) == 64 * 8
    with pytest.raises(ValueError, match="65 colors.*at most 64"):
        PixelArt.from_image(gradient(65))


@pytest.mark.parametrize(
    "size, frames, problem",
    [
        ((513, 1), 1, "513x1"),
        ((1, 513), 1, "1x513"),
        ((400, 251), 1, "100,400 pixels"),
        ((1, 2), 65, "65 frames"),
    ],
)
def test_refuses_what_the_contract_cannot_store(tmp_path, size, frames, problem):
    stills = []
    for index in range(frames):
        still = Image.new("RGBA", size, RED)
        still.putpixel((0, 0), (0, 0, index, 255))
        stills.append(still)
    path = tmp_path / "art.png"
    stills[0].save(path, save_all=True, append_images=stills[1:], duration=100)
    with pytest.raises(ValueError, match=problem):
        PixelArt.from_image(path)


@pytest.mark.parametrize("size", [(400, 250), (512, 195), (195, 512)])
def test_the_largest_picture_fits(size):
    largest = Image.new("RGBA", size, RED)
    largest.putpixel((0, 0), GREEN)
    assert len(PixelArt.from_image(largest).pixels) == size[0] * size[1]


def test_the_longest_animation_fits(tmp_path):
    stills = [Image.new("RGBA", (1, 1), (0, 0, index, 255)) for index in range(64)]
    path = tmp_path / "art.png"
    stills[0].save(path, save_all=True, append_images=stills[1:], duration=100)
    assert PixelArt.from_image(path).frame_count == 64
