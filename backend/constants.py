"""Shared constants. Zephyr ships with no sample data: every creator in matching is a real, set-up account."""

GENRES = [
    "Music",
    "Entertainment",
    "Comedy",
    "Lifestyle",
    "Fashion & Beauty",
    "Food & Drink",
    "Gaming",
    "Tech",
    "Fitness & Wellness",
    "Travel",
    "Education",
    "Sports",
    "Art & Design",
    "Other",
]

# ---------------- campaign brief and creator profile options ----------------
OBJECTIVES = ["Awareness", "Engagement", "Sales & conversions", "App installs", "Event attendance"]
PLATFORMS = ["tiktok", "instagram", "youtube", "spotify"]
FORMATS = ["Short video", "Story", "Feed post", "Long video", "Live stream", "Song placement", "Event appearance"]
# Follower range per tier: [min, max). None = no upper bound.
SIZE_TIERS = {
    "nano": (0, 10_000),
    "micro": (10_000, 100_000),
    "mid": (100_000, 500_000),
    "macro": (500_000, 1_000_000),
    "mega": (1_000_000, None),
}
AGE_RANGES = ["13-17", "18-24", "25-34", "35-44", "45+"]
GENDER_SKEWS = ["any", "mostly_female", "mostly_male"]
COUNTRIES = ["Romania", "Moldova", "Bulgaria", "Hungary", "Serbia", "Greece", "Poland", "Germany", "Italy", "Spain",
             "France", "United Kingdom", "United States", "Other"]
LANGUAGES = ["Romanian", "English", "Hungarian", "Spanish", "Italian", "French", "German", "Other"]
CONTENT_RULES = ["Family-friendly", "No explicit language", "No alcohol or smoking on camera", "No political content",
                 "Clear #ad disclosure"]
# Creators can exclude these brand industries; a brand in one of them is filtered out for that creator.
BRAND_EXCLUSIONS = ["Alcohol", "Gambling", "Politics", "Weight loss", "Adult content", "Religion", "Financial products"]
INDUSTRIES = ["Beverages", "Food", "Fashion", "Beauty", "Tech", "Gaming", "Telecom", "Automotive", "Retail", "Travel",
              "Entertainment", "Sports", "Education", "Health & Fitness", "Music", *BRAND_EXCLUSIONS, "Other"]

OPTIONS = {
    "objectives": OBJECTIVES, "platforms": PLATFORMS, "formats": FORMATS, "size_tiers": list(SIZE_TIERS),
    "age_ranges": AGE_RANGES, "gender_skews": GENDER_SKEWS, "countries": COUNTRIES, "languages": LANGUAGES,
    "content_rules": CONTENT_RULES, "industries": INDUSTRIES,
}

# ---------------- Fit Score ----------------
# Gemini scores each criterion 0-100; the backend computes the final score from these weights (sum = 100).
FIT_WEIGHTS = {"niche": 30, "audience": 25, "engagement": 15, "budget": 10, "platform": 10, "track_record": 5,
               "safety": 5}
FIT_MISSING_SCORE = 20       # score for a criterion the creator has no data for
SAFETY_CAP_BELOW = 30        # safety under this ...
SAFETY_CAP = 40              # ... caps the final score at this
