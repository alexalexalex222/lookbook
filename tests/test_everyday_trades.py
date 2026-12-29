"""A website for a business the library has no page for still gets page guidance and a sensible example."""

from pathlib import Path

import pytest

from design_router_mcp.normalizer import extract_inline_negative_tokens, page_owner
from design_router_mcp.schemas import DesignContextRequest
from design_router_mcp.service import resolve_design_context

ROOT = Path(__file__).resolve().parents[1]

TRADES = {
    "a piano tuner who drives out to homes. Most people call because a key sticks": "tuning_and_repair",
    "a knife sharpener with a van that parks at the farmers market": "tuning_and_repair",
    "a bakery that sells out by ten": "food_and_drink",
    "a small restaurant with twelve tables": "food_and_drink",
    "a florist": "shop",
    "a second-hand bookshop": "shop",
    "a dog groomer": "pets",
    "a house cleaner": "home_help",
    "a yoga studio": "lessons",
    "a wedding photographer": "photos_and_events",
    "a tattoo studio": "hair_and_tattoo",
    "an accountant for small shops": "money_advice",
    "a car mechanic": "car_repair",
    "a church in a small town": "community",
    "a beekeeper who sells honey": "farm",
    "a funeral home": "funeral",
    "a land surveyor": "office_work",
    "a garden designer": "garden_care",
}


def resolve(task: str, surface: str = "website"):
    return resolve_design_context(surface=surface, task=task, repo_root=ROOT).metadata


@pytest.mark.parametrize("who, trade", TRADES.items())
@pytest.mark.parametrize("surface", ["website", "landing.page"])
def test_everyday_trades_get_a_page(who, trade, surface):
    found = resolve(f"A website for {who}", surface)
    assert (found["surface_kind"], found["vertical"]) == ("landing", trade)
    assert found["route_confidence"]["decision"] != "clarify"


def test_an_unknown_business_is_not_asked_to_explain_itself():
    found = resolve("A website for a marine biologist who gives talks")
    assert found["surface_kind"] == "landing"
    assert found["route_confidence"]["decision"] == "route_with_caution"


@pytest.mark.parametrize("task", ["build a local service homepage", "A website for a small business", "a modern landing page"])
def test_a_page_for_nobody_in_particular_still_asks(task):
    assert resolve(task)["route_confidence"]["decision"] == "clarify"


def test_a_tool_for_a_shop_stays_a_tool():
    assert resolve("A calendar for a hair salon", "app")["surface_kind"] == "app"
    assert page_owner(DesignContextRequest(surface="website", task="A website for an app that tracks sleep")) is None


def test_piano_is_not_the_word_no():
    assert extract_inline_negative_tokens(["a piano tuner", "a casino night"]) == set()
    assert "dark" in extract_inline_negative_tokens(["no dark hero"])


@pytest.mark.parametrize("who", ["yoga studio", "tattoo studio", "florist", "piano tuner"])
def test_the_second_examples_are_pages_for_businesses(who):
    markdown = resolve_design_context(surface="website", task=f"A website for a {who}", repo_root=ROOT).markdown
    source = markdown.split("# Example Source")[1]
    assert "instrument-studio" not in source and "markets-terminal" not in source
    assert "emberforge" not in source or who == "yoga studio"
    alone = markdown.split("What belongs to the example alone:")
    assert len(alone) == 1 or not alone[1].lstrip().startswith(("#", "-"))
