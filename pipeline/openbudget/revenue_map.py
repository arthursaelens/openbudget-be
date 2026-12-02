"""Hand-made mapping between the rows of the toelichting tables, the FPS Finance columns and the revenue types shown."""
from __future__ import annotations

# AT rows (FR or NL label, case-insensitive regex). (key, parent key or None for top level, regex)
# nested rows (soit/dont/waaronder) carry a parent; top-level rows None.
AT_ROWS: list[tuple[str, str | None, str]] = [
    ("movable", None, r"^(Précompte mobilier|Roerende voorheffing)$"),
    ("movable_rolls", "movable", r"^(Rôles|Kohieren)$"),
    ("advance", None, r"^(Versements anticipés|Voorafbetalingen)$"),
    ("assess", None, r"^(Rôles|Kohieren)$"),
    ("assess_cit", "assess", r"^(Rôles sociétés|Kohieren vennootschappen)"),
    ("assess_pit", "assess", r"^(Rôles personnes physiques|Kohieren natuurlijke personen)"),
    ("wage", None, r"^(Précompte professionnel|Bedrijfsvoorheffing)$"),
    ("direct_total", None, r"^(Total contributions directes|Totaal directe belastingen)$"),
    ("customs", None, r"^(Douanes?|Douane)$"),
    ("excise", None, r"^(Accises et divers|Accijnzen en diversen)$"),
    ("vat", None, r"^(TVA|Btw)$"),
    ("vat_pure", "vat", r"^(TVA pure|zuivere btw)"),
    ("vat_misc", "vat", r"divers|diverse"),
    ("registration", None, r"^(Droits d'enregistrement( régionaux)?|Registratierechten|Gewestelijke registratierechten)$"),
    ("misc_fines", None, r"^(Divers et amendes|Diversen en boetes)$"),
    ("inheritance", None, r"^(Droits de succession|Successierechten)$"),
    ("regularisation", None, r"^(Régularisation fiscale|Fiscale regularisatie)"),
    ("savings", None, r"^(Taxe épargne à long terme|Jaarlijkse taks op het langetermijnsparen)"),
    ("total", None, r"^(TOTAL DES RECETTES FISCALES|TOTAAL FISCALE ONTVANGSTEN)$"),
]
COMPONENTS = [k for k, _, _ in AT_ROWS if k not in ("movable_rolls", "assess", "vat", "direct_total")]

# Revenue types shown on the page: id -> labels, components (AT rows added up), approximation note key
ROWS: list[dict] = [
    {"id": "pit", "components": ["wage", "assess_pit"], "approx": True,
     "label": {"nl": "Personenbelasting (≈)", "fr": "Impôt des personnes physiques (≈)", "en": "Personal income tax (≈)", "de": "Einkommensteuer (≈)"}},
    {"id": "cit", "components": ["advance", "assess_cit"], "approx": True,
     "label": {"nl": "Vennootschapsbelasting (≈)", "fr": "Impôt des sociétés (≈)", "en": "Corporate income tax (≈)", "de": "Körperschaftsteuer (≈)"}},
    {"id": "movable", "components": ["movable"], "approx": False,
     "label": {"nl": "Roerende voorheffing", "fr": "Précompte mobilier", "en": "Withholding tax on movable income", "de": "Quellensteuer auf bewegliche Einkünfte"}},
    {"id": "other_direct", "components": ["other_direct"], "approx": False,
     "label": {"nl": "Andere directe belastingen", "fr": "Autres impôts directs", "en": "Other direct taxes", "de": "Sonstige direkte Steuern"}},
    {"id": "vat", "components": ["vat_pure"], "approx": False,
     "label": {"nl": "Btw", "fr": "TVA", "en": "VAT", "de": "MwSt."}},
    {"id": "vat_misc", "components": ["vat_misc"], "approx": False,
     "label": {"nl": "Diverse rechten en taksen (o.a. verzekeringstaksen)", "fr": "Droits et taxes divers (dont taxes sur les assurances)",
               "en": "Miscellaneous duties and taxes (incl. insurance taxes)", "de": "Verschiedene Abgaben und Gebühren (u. a. Versicherungssteuern)"}},
    {"id": "excise", "components": ["excise"], "approx": False,
     "label": {"nl": "Accijnzen", "fr": "Accises", "en": "Excise duties", "de": "Verbrauchsteuern (Akzisen)"}},
    {"id": "customs", "components": ["customs"], "approx": False,
     "label": {"nl": "Douanerechten", "fr": "Droits de douane", "en": "Customs duties", "de": "Zölle"}},
    {"id": "registration", "components": ["registration"], "approx": False,
     "label": {"nl": "Registratierechten", "fr": "Droits d'enregistrement", "en": "Registration duties", "de": "Registrierungsgebühren"}},
    {"id": "misc_fines", "components": ["misc_fines"], "approx": False,
     "label": {"nl": "Diversen en boetes", "fr": "Divers et amendes", "en": "Miscellaneous and fines", "de": "Verschiedenes und Geldbußen"}},
    {"id": "inheritance", "components": ["inheritance"], "approx": False,
     "label": {"nl": "Successierechten", "fr": "Droits de succession", "en": "Inheritance duties", "de": "Erbschaftsteuer"}},
    {"id": "savings", "components": ["savings", "regularisation"], "approx": False,
     "label": {"nl": "Langetermijnsparen en fiscale regularisatie", "fr": "Épargne à long terme et régularisation fiscale",
               "en": "Long-term savings tax and tax regularisation", "de": "Langzeitsparsteuer und Steuerregularisierung"}},
]

# FPS Finance columns (EN_data_M, header number in brackets) -> AT components. "other_*" are residuals.
FPS_COLUMNS = {
    "wage": 7, "advance": 4, "assess_pit": 5, "assess_cit": 6, "movable": 3,
    "customs": 9, "excise": 10, "registration": 11, "vat_pure": 12, "vat_misc": 13,
    "inheritance": 15, "savings": 16, "regularisation": 17,
    "direct_total": 1, "indirect_total": 8, "total_before_corrections": 18,
}

RECIPIENTS = [
    ("eu", r"^(TOTAL UNION EUROP|TOTAAL EUROPESE UNIE)"),
    ("regions", r"^(TOTAL RÉGIONS|TOTAAL GEWESTEN)"),
    ("communities", r"^(TOTAL COMMUNAUTÉS|TOTAAL GEMEENSCHAPPEN)"),
    ("social_security", r"^(TOTAL SÉCURITÉ SOCIALE|TOTAAL SOCIALE ZEKERHEID)$"),
    ("misc", r"^(TOTAL DIVERS|TOTAAL DIVERSEN)$"),
    ("total", r"^(TOTAL|TOTAAL)$"),
]
