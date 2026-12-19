"""Tests for priority scoring and weather scoring."""
import pytest
from allocation.priority import calculate_shortage_score, calculate_priority_score
from weather.open_meteo import score_weather_for_resources


def test_shortage_score_basic():
    assert calculate_shortage_score(requested_quantity=200, available_quantity=50) == 0.75


def test_shortage_score_surplus():
    assert calculate_shortage_score(100, 120) == 0.0


def test_shortage_score_nothing():
    assert calculate_shortage_score(100, 0) == 1.0


def test_priority_score():
    p = calculate_priority_score(requested_quantity=200, available_quantity=50, weather_severity=0.90)
    assert p == pytest.approx(0.795, rel=1e-4)


def test_weather_cold_dry():
    scores = score_weather_for_resources(min_temp_c=5.0, total_rain_mm=0.0)
    assert scores["blankets"] == 1.0
    assert scores["warm_clothes"] == 1.0
    assert scores["tarpaulin_sheets"] == 0.0


def test_weather_warm_rainy():
    scores = score_weather_for_resources(min_temp_c=22.0, total_rain_mm=50.0)
    assert scores["blankets"] == 0.0
    assert scores["warm_clothes"] == 0.0
    assert scores["tarpaulin_sheets"] == 1.0
