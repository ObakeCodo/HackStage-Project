{
  "project": "Zephyr",
  "goal": "Pixel-close implementation blueprint extracted from locked reference images + written spec. Do NOT invent new style; use these tokens everywhere.",

  "gradient_restriction_rule": {
    "prohibited": [
      "NEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.",
      "NEVER let gradients cover more than 20% of viewport.",
      "NEVER apply gradients to text-heavy content or reading areas.",
      "NEVER use gradients on small UI elements (<100px width).",
      "NEVER stack multiple gradient layers in the same viewport."
    ],
    "enforcement": "IF gradient area exceeds 20% of viewport OR impacts readability THEN fallback to solid colors or simple, two-color gradients.",
    "allowed_usage": [
      "Hero/landing sections (background only, ensure text readability).",
      "Section backgrounds (not content blocks).",
      "Large CTA buttons / major interactive elements (light/simple gradients only).",
      "Decorative overlays and accent visuals."
    ]
  },

  "design_tokens": {
    "colors": {
      "canvas": {
        "bg": "#0A0A0A",
        "note": "Locked by spec: near-black, completely flat. No vignette/bloom."
      },
      "greens_locked_scale": {
        "deep": "#0D3321",
        "mid": "#15803D",
        "primary": "#22C55E",
        "light": "#86EFAC",
        "usage": [
          "status pills (MATCHED uses green-tinted)",
          "active-nav highlight pill",
          "primary buttons",
          "small label chips in UGC panel",
          "chart line/area accents"
        ]
      },
      "gold_reserved": {
        "gold": "#C9A227",
        "usage_only": [
          "Fit Score circular badge",
          "Account role pill (BRAND/ARTIST)"
        ],
        "never_use_elsewhere": true
      },
      "surfaces": {
        "sidebar_bg": "#0A0A0A",
        "card_1": "#121317",
        "card_2": "#191A1E",
        "card_3": "#23272C",
        "input_bg": "#1A1D21",
        "popover_bg": "#121317",
        "overlay_dim": "rgba(0,0,0,0.62)",
        "note": "Images show subtle stepping (#121317 → #191A1E → #23272C). Keep opaque; no blur/translucency."
      },
      "borders": {
        "hairline": "rgba(255,255,255,0.08)",
        "hairline_stronger": "rgba(255,255,255,0.12)",
        "divider": "rgba(255,255,255,0.06)",
        "focus_ring": "rgba(34,197,94,0.35)",
        "note": "Elevation comes from slight lightness + thin low-opacity border. Avoid heavy shadows."
      },
      "text": {
        "primary": "#FFFFFF",
        "secondary": "rgba(255,255,255,0.72)",
        "muted": "rgba(255,255,255,0.56)",
        "faint": "rgba(255,255,255,0.40)",
        "on_green": "#07140D",
        "on_gold": "#0A0A0A"
      },
      "status_pills": {
        "MATCHED": {
          "bg": "rgba(34,197,94,0.16)",
          "text": "#86EFAC",
          "border": "rgba(34,197,94,0.22)"
        },
        "REVIEWING": {
          "bg": "rgba(255,255,255,0.08)",
          "text": "rgba(255,255,255,0.72)",
          "border": "rgba(255,255,255,0.10)"
        },
        "PENDING": {
          "bg": "rgba(255,255,255,0.06)",
          "text": "rgba(255,255,255,0.56)",
          "border": "rgba(255,255,255,0.10)"
        }
      },
      "semantic": {
        "error": {
          "bg": "rgba(220,38,38,0.10)",
          "border": "rgba(220,38,38,0.22)",
          "text": "rgba(248,113,113,0.95)",
          "link": "rgba(248,113,113,0.95)"
        },
        "loading_muted_fit_badge": {
          "bg": "rgba(255,255,255,0.10)",
          "text": "rgba(255,255,255,0.35)",
          "pulse": "opacity 0.55→0.95"
        }
      },
      "active_nav_pill": {
        "bg": "rgba(13,51,33,0.85)",
        "text": "#86EFAC",
        "icon": "#86EFAC",
        "note": "Spec says solid muted-green pill; images read as desaturated green. Use deep scale + opacity."
      }
    },

    "typography": {
      "fonts": {
        "display_ui": {
          "family": "Exo 2",
          "use_for": ["nav", "headers", "labels", "buttons", "pills"]
        },
        "body_data": {
          "family": "Inter",
          "use_for": ["body text", "table data", "dense numbers"]
        },
        "mono": {
          "family": "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
          "preferred": "JetBrains Mono",
          "use_for": ["partnership code pill", "IDs like ZPH-4821"]
        }
      },
      "casing_rules": {
        "uppercase_only": ["labels", "pills", "section micro-headings like ACTIVE MATCHES, RECENT MATCHES, INCOMING OFFERS, CAMPAIGN PERFORMANCE", "status pills MATCHED/REVIEWING/PENDING", "role pill BRAND/ARTIST", "vault FIT SCORE caption"],
        "sentence_case": ["nav items", "buttons", "inputs", "page headings"]
      },
      "scale_px": {
        "page_title": {"font": "Exo 2", "size": 18, "weight": 600, "tracking": "0em"},
        "section_title": {"font": "Exo 2", "size": 16, "weight": 600, "tracking": "0em"},
        "label_upper": {"font": "Exo 2", "size": 12, "weight": 700, "tracking": "0.08em"},
        "nav_item": {"font": "Exo 2", "size": 14, "weight": 500, "tracking": "0em"},
        "body": {"font": "Inter", "size": 14, "weight": 400, "tracking": "0em", "line_height": 1.5},
        "body_muted": {"font": "Inter", "size": 13, "weight": 400, "tracking": "0em", "line_height": 1.5},
        "kpi_number": {"font": "Inter", "size": 44, "weight": 700, "tracking": "-0.02em"},
        "tile_number_small": {"font": "Inter", "size": 28, "weight": 700, "tracking": "-0.02em"},
        "fit_badge_number": {"font": "Inter", "size": 18, "weight": 800, "tracking": "-0.02em"},
        "button": {"font": "Exo 2", "size": 14, "weight": 600, "tracking": "0em"},
        "pill": {"font": "Exo 2", "size": 11, "weight": 700, "tracking": "0.08em"}
      }
    },

    "radii_px": {
      "card": 12,
      "input": 10,
      "button": 10,
      "pill": 999,
      "active_nav_pill": 999,
      "fit_badge": 999,
      "note": "Images read as 8–12px for cards/buttons; use 12px for cards, 10px for controls for consistency."
    },

    "spacing_px": {
      "page_padding": {"mobile": 16, "desktop": 24},
      "card_padding": 20,
      "tile_padding": 22,
      "stack_gap": 12,
      "section_gap": 24,
      "grid_gap": 20,
      "list_row_height": 52,
      "sidebar_item_height": 40
    },

    "layout_dimensions": {
      "sidebar": {
        "expanded_width": 246,
        "collapsed_width": 66,
        "top_wordmark_height": 28,
        "icon_size": 18,
        "item_padding_x": 12,
        "item_gap_y": 6,
        "divider_border": "1px solid rgba(255,255,255,0.08)"
      },
      "drawer": {
        "width": 320,
        "overlay": "rgba(0,0,0,0.62)",
        "dock": "right",
        "padding": 24
      },
      "modal": {
        "width": 490,
        "radius": 12,
        "padding": 24,
        "overlay": "rgba(0,0,0,0.62)"
      },
      "auth_card": {
        "width": 420,
        "radius": 12,
        "padding": 24
      },
      "vault_card": {
        "width": 520,
        "radius": 14,
        "padding": 28
      }
    },

    "signature_fit_score_badge": {
      "fill": "#C9A227",
      "text": "#0A0A0A",
      "border": "rgba(0,0,0,0.18)",
      "radial_highlight": "radial-gradient(120% 120% at 30% 25%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.00) 55%)",
      "sizes_px": {
        "list_row": 24,
        "artist_card": 52,
        "drawer": 56,
        "vault": 112
      },
      "number_sizes_px": {
        "list_row": 12,
        "artist_card": 22,
        "drawer": 24,
        "vault": 44
      },
      "caption": {
        "vault_fit_score_label": {"text": "FIT SCORE", "font": "Exo 2", "size": 11, "weight": 800, "tracking": "0.12em", "color": "rgba(255,255,255,0.56)"}
      },
      "loading_state": {
        "bg": "rgba(255,255,255,0.10)",
        "text": "rgba(255,255,255,0.35)",
        "animation": "pulse 1.1s ease-out infinite"
      }
    },

    "single_glow_recipe": {
      "rule": "Only ONE small, soft, green-tinted glow behind ONE focal element per page. Never spread across canvas.",
      "css": {
        "pseudo_element": "::before",
        "gradient": "radial-gradient(closest-side, rgba(34,197,94,0.22), rgba(34,197,94,0.00) 70%)",
        "size": "220px 220px",
        "blur": "12px",
        "opacity": 1,
        "position": "center",
        "z_index": -1
      },
      "focal_elements_by_page": {
        "brand_dashboard": "Tall 'Active matches' tile",
        "analytics": "Main area chart card",
        "matches": "None (avoid glow; grid already dense)",
        "campaigns": "None (avoid glow; kanban columns)",
        "account": "None",
        "vault": "Large Fit Score badge",
        "empty_state": "Primary CTA button OR icon container (choose one; prefer CTA)"
      }
    },

    "motion": {
      "durations_ms": {
        "micro": 160,
        "standard": 220,
        "drawer": 260,
        "modal": 280
      },
      "easing": {
        "primary": "cubic-bezier(0.16, 1, 0.3, 1)",
        "rule": "Never ease-in. Use ease-out only."
      },
      "patterns": {
        "drawer": "slide in from right + slight scale from trigger origin",
        "popover": "scale/slide from trigger origin (not center)",
        "modal": "centered exception"
      }
    }
  },

  "component_specs": {
    "component_path": {
      "shadcn_ui": {
        "button": "/app/frontend/src/components/ui/button.jsx",
        "card": "/app/frontend/src/components/ui/card.jsx",
        "badge": "/app/frontend/src/components/ui/badge.jsx",
        "tabs": "/app/frontend/src/components/ui/tabs.jsx",
        "input": "/app/frontend/src/components/ui/input.jsx",
        "label": "/app/frontend/src/components/ui/label.jsx",
        "select": "/app/frontend/src/components/ui/select.jsx",
        "switch": "/app/frontend/src/components/ui/switch.jsx",
        "popover": "/app/frontend/src/components/ui/popover.jsx",
        "dropdown_menu": "/app/frontend/src/components/ui/dropdown-menu.jsx",
        "dialog": "/app/frontend/src/components/ui/dialog.jsx",
        "drawer": "/app/frontend/src/components/ui/drawer.jsx",
        "separator": "/app/frontend/src/components/ui/separator.jsx",
        "table": "/app/frontend/src/components/ui/table.jsx",
        "scroll_area": "/app/frontend/src/components/ui/scroll-area.jsx",
        "sonner": "/app/frontend/src/components/ui/sonner.jsx",
        "skeleton": "/app/frontend/src/components/ui/skeleton.jsx"
      }
    },

    "shell_sidebar": {
      "structure": [
        "Fixed left sidebar (bg same as canvas)",
        "Hairline border on right",
        "Wordmark top",
        "Nav list",
        "Collapse control",
        "Account badge bottom"
      ],
      "nav_items_brand": ["Dashboard", "Analytics", "Matches", "Campaigns", "Account"],
      "nav_items_artist": ["Dashboard", "Matches", "Campaigns", "Account"],
      "tailwind_recipe": {
        "sidebar": "fixed left-0 top-0 h-dvh bg-[var(--z-canvas)] border-r border-[color:var(--z-border-hairline)]",
        "expanded": "w-[246px]",
        "collapsed": "w-[66px]",
        "nav_item": "h-10 px-3 rounded-full flex items-center gap-3 text-[14px] font-medium",
        "nav_item_active": "bg-[color:var(--z-nav-active-bg)] text-[color:var(--z-nav-active-fg)]",
        "icon": "size-[18px]"
      },
      "collapse_control": {
        "placement": "Bottom of nav list, above account badge",
        "interaction": "Toggles width 246↔66; collapsed shows icons only",
        "data_testid": "sidebar-collapse-button"
      }
    },

    "account_badge_and_popover": {
      "badge": {
        "layout": "Avatar (28px) + name + gold role pill",
        "role_pill": {
          "bg": "#C9A227",
          "text": "#0A0A0A",
          "radius": 999,
          "padding": "px-2 py-0.5",
          "font": "Exo 2 11px 800 tracking 0.12em",
          "uppercase": true
        },
        "data_testid": "sidebar-account-badge"
      },
      "popover": {
        "trigger": "click pins open; hover preview closes 220ms after mouse leaves if not pinned",
        "close": ["Escape", "outside click", "selecting an item"],
        "items": [
          {"label": "Account", "data_testid": "sidebar-account-popover-account"},
          {"label": "Log out", "variant": "destructive", "data_testid": "sidebar-account-popover-logout"}
        ],
        "divider": "Separator between Account and Log out"
      }
    },

    "buttons": {
      "primary": {
        "bg": "#22C55E",
        "text": "#07140D",
        "radius": 10,
        "height": 40,
        "padding": "px-4",
        "hover": "bg-[#1FB455]",
        "active": "translate-y-px",
        "focus": "ring-2 ring-[color:var(--z-ring)] ring-offset-0",
        "data_testid_examples": ["new-campaign-button", "create-brief-submit-button", "accept-partnership-button"]
      },
      "secondary": {
        "bg": "transparent",
        "border": "rgba(255,255,255,0.12)",
        "text": "rgba(255,255,255,0.72)",
        "hover": "bg-[rgba(255,255,255,0.06)]",
        "data_testid_examples": ["drawer-close-button", "ugc-regenerate-button"]
      },
      "quiet_link": {
        "style": "underline text-[color:var(--z-text-muted)] hover:text-[color:var(--z-text-secondary)]",
        "data_testid_examples": ["create-brief-cancel-link", "vault-decline-link", "forgot-password-link"]
      }
    },

    "inputs": {
      "base": {
        "bg": "#1A1D21",
        "border": "rgba(255,255,255,0.10)",
        "text": "#FFFFFF",
        "placeholder": "rgba(255,255,255,0.40)",
        "radius": 10,
        "height": 40,
        "focus": "outline-none ring-2 ring-[rgba(34,197,94,0.35)] border-[rgba(34,197,94,0.22)]"
      },
      "search": {
        "left_icon": "lucide Search size-16",
        "chip_filters": ["All genres", "Available now"],
        "data_testid": "matches-search-input"
      }
    },

    "chips_and_pills": {
      "filter_chip": {
        "bg": "rgba(255,255,255,0.06)",
        "border": "rgba(255,255,255,0.10)",
        "text": "rgba(255,255,255,0.72)",
        "radius": 999,
        "height": 32,
        "padding": "px-3",
        "data_testid_examples": ["matches-filter-all-genres", "matches-filter-available-now"]
      },
      "genre_tag": {
        "bg": "rgba(255,255,255,0.06)",
        "text": "rgba(255,255,255,0.72)",
        "radius": 999,
        "padding": "px-2 py-0.5",
        "font": "Exo 2 11px 700 tracking 0.08em",
        "uppercase": false
      }
    },

    "pages_locked_layouts": {
      "dashboard_brand": {
        "stat_tiles": "2×2 bento exactly: left column tall 'Active matches' (glow focal) + 'Offers' below; right column 'Campaigns' + 'Artists'",
        "recent_matches": "Full-width list with name + gold Fit Score badge + status pill",
        "quiet_new_brief": "Place '+ New brief' quiet button in Recent matches header (right aligned)"
      },
      "dashboard_artist": {
        "stat_tiles": "One row of four tiles",
        "incoming_offers": "List with brand name + gold Fit Score + status pill"
      },
      "analytics": {
        "hero_chart_card": "Dominant area chart card with subtle green area fill; month labels; bold total figure",
        "kpi_strip": "Quiet 4-col strip Contacts/Outreach/Avg fit/Campaigns",
        "recent_activity": "List"
      },
      "matches": {
        "top_controls": "Compact search bar + 2 filter chips",
        "grid": "3-col grid of artist cards",
        "artist_card": "Avatar w availability dot, name, one genre tag, large gold Fit Score circle dominant, one supporting line, 'View profile' button"
      },
      "campaigns": {
        "header": "Title + solid-green 'New campaign' button",
        "kanban": "4 columns Prospecting/In progress/Live/Completed with count badges",
        "card": "Compact: name, budget, avatar stack, thin left accent bar"
      },
      "create_brief_modal": {
        "fields": ["Campaign goal", "Budget", "Target genre", "Audience size"],
        "actions": ["Cancel (quiet link)", "Create brief (primary)"]
      },
      "detail_drawer": {
        "header": "Name + gold Fit Score",
        "content": "3 stat rows + 1 bio line",
        "actions": ["Primary Send offer/Edit campaign", "Quiet Close"]
      },
      "ugc_script_panel": {
        "dock": "Right-docked panel",
        "sections": ["Hook", "Scene 1", "Scene 2", "Call to action"],
        "label_chips": "Small green label chips",
        "actions": ["Regenerate (secondary)", "Approve script (primary)"]
      },
      "account": {
        "tabs": ["Profile", "General settings"],
        "profile": ["Avatar with pencil edit affordance", "Full name input with inline gold role pill", "Email", "Company", "Save changes"],
        "general": ["Email notifications toggle", "Compact table view toggle", "Default currency select RON/EUR", "Save changes"]
      },
      "vault": {
        "shell": "No shell",
        "card": "Centered card with wordmark, matched headline, with {Brand} + campaign name, large gold Fit Score badge + FIT SCORE caption, partnership code monospace pill, Accept partnership primary + Decline quiet link"
      },
      "auth": {
        "shell": "No shell",
        "card": "Centered card with tabs Log in / Sign up",
        "signup_role_toggle": "Two-way role toggle Brand/Agency vs Artist/Talent",
        "extras": ["Password eye toggle", "Forgot password? link"]
      }
    }
  },

  "additional_screens_without_reference": {
    "artist_setup_one_time": {
      "shell": "No shell; centered card like Login",
      "fields": ["Artist name", "Genre select", "Audience size", "Engagement rate %", "Short bio"],
      "cta": "Primary button",
      "data_testid": "artist-setup-submit-button"
    },
    "reset_password": {
      "shell": "No shell; centered card like Login",
      "fields": ["Email"],
      "cta": "Primary button",
      "data_testid": "reset-password-submit-button"
    },
    "campaign_drawer_edit_mode": {
      "same_drawer": true,
      "edit_fields": ["Name", "Budget", "Stage"],
      "controls": "Inline inputs; preserve spacing/typography"
    },
    "genre_dropdown_popover": {
      "trigger": "All genres chip",
      "component": "Popover + Command list",
      "data_testid": "matches-genre-popover"
    }
  },

  "data_testid_conventions": {
    "rule": "All interactive and key informational elements MUST include data-testid (kebab-case, role-based).",
    "examples": [
      "login-form-submit-button",
      "signup-role-toggle-artist",
      "sidebar-nav-dashboard-link",
      "matches-artist-card-view-profile-button",
      "fit-score-badge",
      "campaigns-new-campaign-button",
      "drawer-send-offer-button",
      "toast-error-banner"
    ]
  },

  "implementation_notes_nextjs_js": {
    "fonts": {
      "next_font_google": "Use next/font/google in Next.js 15 App Router (JS). Export CSS variables for Exo_2 and Inter; apply Exo 2 to headings/nav/labels/buttons and Inter to body/data.",
      "example": "import { Exo_2, Inter } from 'next/font/google'"
    },
    "tailwind_tokens": {
      "approach": "Define CSS custom properties in globals.css (or app/globals.css) and reference via Tailwind arbitrary values (bg-[color:var(--z-canvas)]).",
      "required_vars": [
        "--z-canvas",
        "--z-surface-1",
        "--z-surface-2",
        "--z-surface-3",
        "--z-input",
        "--z-border-hairline",
        "--z-text-primary",
        "--z-text-secondary",
        "--z-text-muted",
        "--z-green-primary",
        "--z-green-deep",
        "--z-gold",
        "--z-ring",
        "--z-nav-active-bg",
        "--z-nav-active-fg"
      ]
    }
  },

  "instructions_to_main_agent": [
    "Do NOT use translucency/backdrop-blur/glassmorphism anywhere.",
    "Keep canvas exactly #0A0A0A flat.",
    "Use Exo 2 for nav/headers/labels/buttons; Inter for body/table/data; JetBrains Mono for partnership code.",
    "Gold (#C9A227) ONLY for Fit Score badge + role pill.",
    "Fit Score badge must be identical everywhere; use provided sizes per context.",
    "Only one small green glow per page behind the specified focal element.",
    "All interactive + key info elements must include data-testid attributes.",
    "Motion: <300ms, ease-out only; drawers/popovers animate from trigger origin; modals centered exception.",
    "Sidebar widths must be exactly 246px expanded and 66px collapsed."
  ],

  "general_ui_ux_design_guidelines_appendix": "<General UI UX Design Guidelines>  \n    - You must **not** apply universal transition. Eg: `transition: all`. This results in breaking transforms. Always add transitions for specific interactive elements like button, input excluding transforms\n    - You must **not** center align the app container, ie do not add `.App { text-align: center; }` in the css file. This disrupts the human natural reading flow of text\n   - NEVER: use AI assistant Emoji characters like`🤖🧠💭💡🔮🎯📚🎭🎬🎪🎉🎊🎁🎀🎂🍰🎈🎨🎰💰💵💳🏦💎🪙💸🤑📊📈📉💹🔢🏆🥇 etc for icons. Always use **FontAwesome cdn** or **lucid-react** library already installed in the package.json\n\n **GRADIENT RESTRICTION RULE**\nNEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.  Prohibited gradients: blue-500 to purple 600, purple 500 to pink-500, green-500 to blue-500, red to pink etc\nNEVER use dark gradients for logo, testimonial, footer etc\nNEVER let gradients cover more than 20% of the viewport.\nNEVER apply gradients to text-heavy content or reading areas.\nNEVER use gradients on small UI elements (<100px width).\nNEVER stack multiple gradient layers in the same viewport.\n\n**ENFORCEMENT RULE:**\n    • Id gradient area exceeds 20% of viewport OR affects readability, **THEN** use solid colors\n\n**How and where to use:**\n   • Section backgrounds (not content backgrounds)\n   • Hero section header content. Eg: dark to light to dark color\n   • Decorative overlays and accent elements only\n   • Hero section with 2-3 mild color\n   • Gradients creation can be done for any angle say horizontal, vertical or diagonal\n\n- For AI chat, voice application, **do not use purple color. Use color like light green, ocean blue, peach orange etc**\n\n</Font Guidelines>\n\n- Every interaction needs micro-animations - hover states, transitions, parallax effects, and entrance animations. Static = dead. \n   \n- Use 2-3x more spacing than feels comfortable. Cramped designs look cheap.\n\n- Subtle grain textures, noise overlays, custom cursors, selection states, and loading animations: separates good from extraordinary.\n   \n- Before generating UI, infer the visual style from the problem statement (palette, contrast, mood, motion) and immediately instantiate it by setting global design tokens (primary, secondary/accent, background, foreground, ring, state colors), rather than relying on any library defaults. Don't make the background dark as a default step, always understand problem first and define colors accordingly\n    Eg: - if it implies playful/energetic, choose a colorful scheme\n           - if it implies monochrome/minimal, choose a black–white/neutral scheme\n\n**Component Reuse:**\n\t- Prioritize using pre-existing components from src/components/ui when applicable\n\t- Create new components that match the style and conventions of existing components when needed\n\t- Examine existing components to understand the project's component patterns before creating new ones\n\n**IMPORTANT**: Do not use HTML based component like dropdown, calendar, toast etc. You **MUST** always use `/app/frontend/src/components/ui/ ` only as a primary components as these are modern and stylish component\n\n**Best Practices:**\n\t- Use Shadcn/UI as the primary component library for consistency and accessibility\n\t- Import path: ./components/[component-name]\n\n**Export Conventions:**\n\t- Components MUST use named exports (export const ComponentName = ...)\n\t- Pages MUST use default exports (export default function PageName() {...})\n\n**Toasts:**\n  - Use `sonner` for toasts\"\n  - Sonner component are located in `/app/src/components/ui/sonner.tsx`\n\nUse 2–4 color gradients, subtle textures/noise overlays, or CSS-based noise to avoid flat visuals.\n</General UI UX Design Guidelines>"
}
