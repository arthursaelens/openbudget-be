.PHONY: sync build fetch refresh compile-content validate test
sync:
	uv sync
build:            ## fetch (cache-aware) + transform + compile content
	uv run python -m openbudget build
refresh:          ## same, ignoring the cache in data/raw/
	uv run python -m openbudget build --refresh
fetch:
	uv run python -m openbudget fetch
compile-content:
	uv run python -m openbudget compile-content
validate:
	uv run python -m openbudget validate
test:
	uv run pytest -q
