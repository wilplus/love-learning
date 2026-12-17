"""Love Learning (the willab-ai package): learn to build small models, on your own computer."""
__version__ = "0.1.0"

from .model import Model, load  # noqa: E402

__all__ = ["Model", "load", "__version__"]
