---
name: design-direction
description: Pick the visual direction before drawing: product-type color palettes (60), font pairings (74) and UI styles. Use when a project has no design system of its own, or when asked to choose colors, fonts or a style.
---

# Design direction

A project's own design system, brand colors and fonts come first. Only choose from these tables when there is none, and say which row you took and why.

## How to choose
1. Find the closest product type in the palette table. Take the whole row; do not mix rows.
2. Take one style that fits the audience and the job of the page. When unsure, Minimalism & Swiss Style.
3. Take one font pairing. Chinese text: these families have no CJK glyphs, so always end the stack with `"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`. Web font hosts may be unreachable; the mock must still look right with the system stack.
4. The rows are a starting point, not checked for every use. Before drawing, check the pairs you will really use: primary or accent as text on the background (4.5:1), and input borders against their surface (3:1). The table's Border color is for decorative dividers only. Add the colors a row lacks: a darker or lighter shade of primary for text and icons, a control border, danger (#B91C1C light, #FCA5A5 dark), success (#047857 light, #6EE7B7 dark).
5. The palette is one theme. Derive the other: dark surfaces from the same hue at low lightness, primary and accent one or two steps lighter, then re-check every text pair for 4.5:1.

## Palettes by product type
| Product type | Primary | On primary | Accent | On accent | Background | Foreground | Card | Muted text | Border |
|---|---|---|---|---|---|---|---|---|---|
| SaaS (General) | #2563EB | #FFFFFF | #EA580C | #000000 | #F8FAFC | #1E293B | #FFFFFF | #475569 | #E2E8F0 |
| Micro SaaS | #6366F1 | #000000 | #059669 | #000000 | #F5F3FF | #1E1B4B | #FFFFFF | #475569 | #E0E7FF |
| E-commerce | #059669 | #000000 | #EA580C | #000000 | #ECFDF5 | #064E3B | #FFFFFF | #475569 | #A7F3D0 |
| E-commerce Luxury | #1C1917 | #FFFFFF | #A16207 | #FFFFFF | #FAFAF9 | #0C0A09 | #FFFFFF | #475569 | #D6D3D1 |
| B2B Service | #0F172A | #FFFFFF | #0369A1 | #FFFFFF | #F8FAFC | #020617 | #FFFFFF | #475569 | #E2E8F0 |
| Financial Dashboard | #0F172A | #FFFFFF | #22C55E | #0F172A | #020617 | #F8FAFC | #0E1223 | #94A3B8 | #334155 |
| Analytics Dashboard | #1E40AF | #FFFFFF | #D97706 | #000000 | #F8FAFC | #1E3A8A | #FFFFFF | #475569 | #DBEAFE |
| Healthcare App | #0891B2 | #000000 | #059669 | #000000 | #ECFEFF | #164E63 | #FFFFFF | #475569 | #A5F3FC |
| Educational App | #4F46E5 | #FFFFFF | #EA580C | #000000 | #EEF2FF | #1E1B4B | #FFFFFF | #475569 | #C7D2FE |
| Creative Agency | #EC4899 | #000000 | #0891B2 | #000000 | #FDF2F8 | #831843 | #FFFFFF | #475569 | #FBCFE8 |
| Portfolio/Personal | #18181B | #FFFFFF | #2563EB | #FFFFFF | #FAFAFA | #09090B | #FFFFFF | #475569 | #E4E4E7 |
| Gaming | #7C3AED | #FFFFFF | #F43F5E | #000000 | #0F0F23 | #E2E8F0 | #1E1C35 | #94A3B8 | #4C1D95 |
| Government/Public Service | #0F172A | #FFFFFF | #0369A1 | #FFFFFF | #F8FAFC | #020617 | #FFFFFF | #475569 | #E2E8F0 |
| Fintech/Crypto | #F59E0B | #0F172A | #8B5CF6 | #000000 | #0F172A | #F8FAFC | #222735 | #94A3B8 | #334155 |
| Social Media App | #E11D48 | #FFFFFF | #2563EB | #FFFFFF | #FFF1F2 | #881337 | #FFFFFF | #475569 | #FECDD3 |
| Productivity Tool | #0D9488 | #000000 | #EA580C | #000000 | #F0FDFA | #134E4A | #FFFFFF | #475569 | #99F6E4 |
| Design System/Component Library | #4F46E5 | #FFFFFF | #EA580C | #000000 | #EEF2FF | #312E81 | #FFFFFF | #475569 | #C7D2FE |
| AI/Chatbot Platform | #7C3AED | #FFFFFF | #0891B2 | #000000 | #FAF5FF | #1E1B4B | #FFFFFF | #475569 | #DDD6FE |
| NFT/Web3 Platform | #8B5CF6 | #000000 | #FBBF24 | #0F172A | #0F0F23 | #F8FAFC | #1E1D35 | #94A3B8 | #4C1D95 |
| Creator Economy Platform | #EC4899 | #000000 | #EA580C | #000000 | #FDF2F8 | #831843 | #FFFFFF | #475569 | #FBCFE8 |
| Remote Work/Collaboration Tool | #6366F1 | #000000 | #059669 | #000000 | #F5F3FF | #312E81 | #FFFFFF | #475569 | #E0E7FF |
| Mental Health App | #8B5CF6 | #000000 | #059669 | #000000 | #FAF5FF | #4C1D95 | #FFFFFF | #475569 | #EDE9FE |
| Pet Tech App | #F97316 | #0F172A | #2563EB | #FFFFFF | #FFF7ED | #9A3412 | #FFFFFF | #475569 | #FED7AA |
| Smart Home/IoT Dashboard | #1E293B | #FFFFFF | #22C55E | #0F172A | #0F172A | #F8FAFC | #1B2336 | #94A3B8 | #475569 |
| EV/Charging Ecosystem | #0891B2 | #000000 | #16A34A | #000000 | #ECFEFF | #164E63 | #FFFFFF | #475569 | #A5F3FC |
| Subscription Box Service | #D946EF | #000000 | #EA580C | #000000 | #FDF4FF | #86198F | #FFFFFF | #475569 | #F5D0FE |
| Podcast Platform | #1E1B4B | #FFFFFF | #F97316 | #0F172A | #0F0F23 | #F8FAFC | #1B1B30 | #94A3B8 | #4338CA |
| Dating App | #E11D48 | #FFFFFF | #EA580C | #000000 | #FFF1F2 | #881337 | #FFFFFF | #475569 | #FECDD3 |
| Micro-Credentials/Badges Platform | #0369A1 | #FFFFFF | #A16207 | #FFFFFF | #F0F9FF | #0C4A6E | #FFFFFF | #475569 | #BAE6FD |
| Knowledge Base/Documentation | #475569 | #FFFFFF | #2563EB | #FFFFFF | #F8FAFC | #1E293B | #FFFFFF | #475569 | #E2E8F0 |
| Hyperlocal Services | #059669 | #000000 | #EA580C | #000000 | #ECFDF5 | #064E3B | #FFFFFF | #475569 | #A7F3D0 |
| Beauty/Spa/Wellness Service | #EC4899 | #000000 | #8B5CF6 | #000000 | #FDF2F8 | #831843 | #FFFFFF | #475569 | #FBCFE8 |
| Luxury/Premium Brand | #1C1917 | #FFFFFF | #A16207 | #FFFFFF | #FAFAF9 | #0C0A09 | #FFFFFF | #475569 | #D6D3D1 |
| Restaurant/Food Service | #DC2626 | #FFFFFF | #A16207 | #FFFFFF | #FEF2F2 | #450A0A | #FFFFFF | #475569 | #FECACA |
| Fitness/Gym App | #F97316 | #0F172A | #22C55E | #0F172A | #1F2937 | #F8FAFC | #313742 | #CBD5E1 | #374151 |
| Real Estate/Property | #0F766E | #FFFFFF | #0369A1 | #FFFFFF | #F0FDFA | #134E4A | #FFFFFF | #475569 | #99F6E4 |
| Travel/Tourism Agency | #0EA5E9 | #0F172A | #EA580C | #000000 | #F0F9FF | #0C4A6E | #FFFFFF | #475569 | #BAE6FD |
| Hotel/Hospitality | #1E3A8A | #FFFFFF | #A16207 | #FFFFFF | #F8FAFC | #1E40AF | #FFFFFF | #475569 | #BFDBFE |
| Wedding/Event Planning | #DB2777 | #FFFFFF | #A16207 | #FFFFFF | #FDF2F8 | #831843 | #FFFFFF | #475569 | #FBCFE8 |
| Legal Services | #1E3A8A | #FFFFFF | #B45309 | #FFFFFF | #F8FAFC | #0F172A | #FFFFFF | #475569 | #CBD5E1 |
| Insurance Platform | #0369A1 | #FFFFFF | #16A34A | #000000 | #F0F9FF | #0C4A6E | #FFFFFF | #475569 | #BAE6FD |
| Banking/Traditional Finance | #0F172A | #FFFFFF | #A16207 | #FFFFFF | #F8FAFC | #020617 | #FFFFFF | #475569 | #E2E8F0 |
| Online Course/E-learning | #0D9488 | #000000 | #EA580C | #000000 | #F0FDFA | #134E4A | #FFFFFF | #475569 | #5EEAD4 |
| Non-profit/Charity | #0891B2 | #000000 | #EA580C | #000000 | #ECFEFF | #164E63 | #FFFFFF | #475569 | #A5F3FC |
| Music Streaming | #1E1B4B | #FFFFFF | #22C55E | #0F172A | #0F0F23 | #F8FAFC | #1B1B30 | #94A3B8 | #312E81 |
| Video Streaming/OTT | #0F0F23 | #FFFFFF | #E11D48 | #FFFFFF | #000000 | #F8FAFC | #0C0C0D | #94A3B8 | #312E81 |
| Job Board/Recruitment | #0369A1 | #FFFFFF | #16A34A | #000000 | #F0F9FF | #0C4A6E | #FFFFFF | #475569 | #BAE6FD |
| Marketplace (P2P) | #7C3AED | #FFFFFF | #16A34A | #000000 | #FAF5FF | #4C1D95 | #FFFFFF | #475569 | #DDD6FE |
| Logistics/Delivery | #2563EB | #FFFFFF | #EA580C | #000000 | #EFF6FF | #1E40AF | #FFFFFF | #475569 | #BFDBFE |
| Agriculture/Farm Tech | #15803D | #FFFFFF | #A16207 | #FFFFFF | #F0FDF4 | #14532D | #FFFFFF | #475569 | #BBF7D0 |
| Construction/Architecture | #64748B | #FFFFFF | #EA580C | #000000 | #F8FAFC | #334155 | #FFFFFF | #475569 | #E2E8F0 |
| Automotive/Car Dealership | #1E293B | #FFFFFF | #DC2626 | #FFFFFF | #F8FAFC | #0F172A | #FFFFFF | #475569 | #E2E8F0 |
| Photography Studio | #18181B | #FFFFFF | #F8FAFC | #0F172A | #000000 | #FAFAFA | #0C0C0C | #94A3B8 | #3F3F46 |
| Coworking Space | #F59E0B | #0F172A | #2563EB | #FFFFFF | #FFFBEB | #78350F | #FFFFFF | #475569 | #FDE68A |
| Home Services (Plumber/Electrician) | #1E40AF | #FFFFFF | #EA580C | #000000 | #EFF6FF | #1E3A8A | #FFFFFF | #475569 | #BFDBFE |
| Childcare/Daycare | #F472B6 | #0F172A | #16A34A | #000000 | #FDF2F8 | #9D174D | #FFFFFF | #475569 | #FCE7F3 |
| Senior Care/Elderly | #0369A1 | #FFFFFF | #16A34A | #000000 | #F0F9FF | #0C4A6E | #FFFFFF | #475569 | #E0F2FE |
| Medical Clinic | #0891B2 | #000000 | #16A34A | #000000 | #F0FDFA | #134E4A | #FFFFFF | #475569 | #CCFBF1 |
| Pharmacy/Drug Store | #15803D | #FFFFFF | #0369A1 | #FFFFFF | #F0FDF4 | #14532D | #FFFFFF | #475569 | #BBF7D0 |
| Dental Practice | #0EA5E9 | #0F172A | #0EA5E9 | #0F172A | #F0F9FF | #0C4A6E | #FFFFFF | #475569 | #BAE6FD |

## Styles
| Style | Best for | Do not use for | Effects |
|---|---|---|---|
| Minimalism & Swiss Style | Enterprise apps, dashboards, documentation sites, SaaS platforms, professional tools | Creative portfolios, entertainment, playful brands, artistic experiments | Subtle hover (200-250ms), smooth transitions, sharp shadows if any, clear type hierarchy, fast loading |
| Neumorphism | Health/wellness apps, meditation platforms, fitness trackers, minimal interaction UIs | Complex apps, critical accessibility, data-heavy dashboards, high-contrast required | Soft box-shadow (multiple: -5px -5px 15px, 5px 5px 15px), smooth press (150ms), inner subtle shadow |
| Glassmorphism | Modern SaaS, financial dashboards, high-end corporate, lifestyle apps, modal overlays, navigation | Low-contrast backgrounds, critical accessibility, performance-limited, dark text on dark | Backdrop blur (10-20px), subtle border (1px solid rgba white 0.2), light reflection, Z-depth |
| Brutalism | Design portfolios, artistic projects, counter-culture brands, editorial/media sites, tech blogs | Corporate environments, conservative industries, critical accessibility, customer-facing professional | No smooth transitions (instant), sharp corners (0px), bold typography (700+), visible grid, large blocks |
| 3D & Hyperrealism | Gaming, product showcase, immersive experiences, high-end e-commerce, architectural viz, VR/AR | Low-end mobile, performance-limited, critical accessibility, data tables/forms | WebGL/Three.js 3D, realistic shadows (layers), physics lighting, parallax (3-5 layers), smooth 3D (300-400ms) |
| Vibrant & Block-based | Startups, creative agencies, gaming, social media, youth-focused, entertainment, consumer | Financial institutions, healthcare, formal business, government, conservative, elderly | Large sections (48px+ gaps), animated patterns, bold hover (color shift), scroll-snap, large type (32px+), 200-300ms |
| Dark Mode (OLED) | Night-mode apps, coding platforms, entertainment, eye-strain prevention, OLED devices, low-light | Print-first content, high-brightness outdoor, color-accuracy-critical | Minimal glow (text-shadow: 0 0 10px), dark-to-light transitions, low white emission, high readability, visible focus |
| Accessible & Ethical | Government, healthcare, education, inclusive products, large audience, legal compliance, public | None - accessibility universal | Clear focus rings (3-4px), ARIA labels, skip links, responsive design, reduced motion, 44x44px touch targets |
| Claymorphism | Educational apps, children's apps, SaaS platforms, creative tools, fun-focused, onboarding, casual games | Formal corporate, professional services, data-critical, serious/medical, legal apps, finance | Inner+outer shadows (subtle, no hard lines), soft press (200ms ease-out), fluffy elements, smooth transitions |
| Aurora UI | Modern SaaS, creative agencies, branding, music platforms, lifestyle, premium products, hero sections | Data-heavy dashboards, critical accessibility, content-heavy where distraction issues | Large flowing CSS/SVG gradients, subtle 8-12s animations, depth via color layering, smooth morph |
| Retro-Futurism | Gaming, entertainment, music platforms, tech brands, artistic projects, nostalgic, cyberpunk | Conservative industries, critical accessibility, professional/corporate, elderly, legal/finance | CRT scanlines (::before overlay), neon glow (text-shadow+box-shadow), glitch effects (skew/offset keyframes) |
| Flat Design | Web apps, mobile apps, cross-platform, startup MVPs, user-friendly, SaaS, dashboards, corporate | Complex 3D, premium/luxury, artistic portfolios, immersive experiences, high-detail | No gradients/shadows, simple hover (color/opacity shift), fast loading, clean transitions (150-200ms ease), minimal icons |
| Skeuomorphism | Legacy apps, gaming, immersive storytelling, premium products, luxury, realistic simulations, education | Modern enterprise, critical accessibility, low-performance, web (use Flat/Modern) | Realistic shadows (layers), depth (perspective), texture details (noise, grain), realistic animations (300-500ms) |
| Motion-Driven | Portfolio sites, storytelling platforms, interactive experiences, entertainment apps, creative, SaaS | Data dashboards, critical accessibility, low-power devices, content-heavy, motion-sensitive | Scroll anim (Intersection Observer), hover (300-400ms), entrance, parallax (3-5 layers), page transitions |
| Micro-interactions | Mobile apps, touchscreen UIs, productivity tools, user-friendly, consumer apps, interactive components | Desktop-only, critical performance, accessibility-first (alternatives needed) | Small hover (50-100ms), loading spinners, success/error state anim, gesture-triggered (swipe/pinch), haptic |
| Inclusive Design | Public services, education, healthcare, finance, government, accessible consumer, inclusive | None - accessibility universal | Haptic feedback (vibration), voice guidance, focus indicators (4px+ ring), motion options, alt content, semantic |
| Zero Interface | Voice assistants, AI platforms, future-forward UX, smart home, contextual computing, ambient experiences | Complex workflows, data-entry heavy, traditional systems, legacy support, explicit control | Voice recognition UI, gesture detection, AI predictions (smooth reveal), progressive disclosure, smart suggestions |
| Soft UI Evolution | Modern enterprise apps, SaaS platforms, health/wellness, modern business tools, professional, hybrid | Extreme minimalism, critical performance, systems without modern OS | Improved shadows (softer than flat, clearer than neumorphism), modern (200-300ms), focus visible, measured contrast targets |
| Neubrutalism | Gen Z brands, startups, creative agencies, Figma-style apps, Notion-style interfaces, tech blogs | Luxury brands, finance, healthcare, conservative industries (too playful) | box-shadow: 4px 4px 0 #000, border: 3px solid #000, no gradients, sharp corners (0px), bold typography |
| Bento Box Grid | Dashboards, product pages, portfolios, Apple-style marketing, feature showcases, SaaS | Dense data tables, text-heavy content, real-time monitoring | grid-template with varied spans, rounded-xl (16px), subtle shadows, hover scale (1.02), smooth transitions |
| Y2K Aesthetic | Fashion brands, music platforms, Gen Z brands, nostalgia marketing, entertainment, youth-focused | B2B enterprise, healthcare, finance, conservative industries, elderly users | linear-gradient metallic, glossy buttons, 3D chrome effects, glow animations, bubble shapes |
| Cyberpunk UI | Gaming platforms, tech products, crypto apps, sci-fi applications, developer tools, entertainment | Corporate enterprise, healthcare, family apps, conservative brands, elderly users | Neon glow (text-shadow), glitch animations (skew/offset), scanlines (::before overlay), terminal fonts |
| Organic Biophilic | Wellness apps, sustainability brands, eco products, health apps, meditation, organic food brands | Tech-focused products, gaming, industrial, urban brands | Rounded corners (16-24px), organic curves (border-radius variations), natural shadows, flowing SVG shapes |
| AI-Native UI | AI products, chatbots, voice assistants, copilots, AI-powered tools, conversational interfaces | Traditional forms, data-heavy dashboards, print-first content | Typing indicators (3-dot pulse), streaming text animations, pulse animations, context cards, smooth reveals |
| Memphis Design | Creative agencies, music sites, youth brands, event promotion, artistic portfolios, entertainment | Corporate finance, healthcare, legal, elderly users, conservative brands | transform: rotate(), clip-path: polygon(), mix-blend-mode, repeating patterns, bold shapes |
| Dimensional Layering | Dashboards, card layouts, modals, navigation, product showcases, SaaS interfaces | Print-style layouts, simple blogs, low-end devices, flat design requirements | z-index stacking, box-shadow elevation (4 levels), transform: translateZ(), backdrop-filter, parallax |
| Exaggerated Minimalism | Fashion, architecture, portfolios, agency landing pages, luxury brands, editorial | E-commerce catalogs, dashboards, forms, data-heavy, elderly users, complex apps | font-size: clamp(3rem 10vw 12rem), font-weight: 900, letter-spacing: -0.05em, massive whitespace |
| Kinetic Typography | Hero sections, marketing sites, video platforms, storytelling, creative portfolios, landing pages | Long-form content, accessibility-critical, data interfaces, forms, elderly users | @keyframes text animation, typing effect, background-clip: text, GSAP ScrollTrigger, split text |
| Parallax Storytelling | Brand storytelling, product launches, case studies, portfolios, annual reports, marketing campaigns | E-commerce, dashboards, mobile-first, SEO-critical, accessibility-required | transform: translateY(scroll), position: fixed/sticky, perspective: 1px, scroll-triggered animations |
| HUD / Sci-Fi FUI | Sci-fi games, space tech, cybersecurity, movie props, immersive dashboards | Standard corporate, reading heavy content, accessible public services | Glow effects, scanning animations, ticker text, blinking markers, fine line drawing |
| Pixel Art | Indie games, retro tools, creative portfolios, nostalgia marketing, Web3/NFT | Professional corporate, modern SaaS, high-res photography sites | Frame-by-frame sprite animation, blinking cursor, instant transitions, marquee text |
| Spatial UI (VisionOS) | Spatial computing apps, VR/AR interfaces, immersive media, futuristic dashboards | Text-heavy documents, high-contrast requirements, non-3D capable devices | Parallax depth, dynamic lighting response, gaze-hover effects, smooth scale on focus |
| E-Ink / Paper | Reading apps, digital newspapers, minimal journals, distraction-free writing, slow-living brands | Gaming, video platforms, high-energy marketing, dark mode dependent apps | No motion blur, distinct page turns, grain/noise texture, sharp transitions (no fade) |
| Gen Z Chaos / Maximalism | Gen Z lifestyle brands, music artists, creative portfolios, viral marketing, fashion | Corporate, government, healthcare, banking, serious tools | Marquee scrolls, jitter, sticker layering, GIF overload, random placement, drag-and-drop |
| Biomimetic / Organic 2.0 | Sustainability tech, biotech, advanced health, meditation, generative art platforms | Standard SaaS, data grids, strict corporate, accounting | Breathing animations, fluid morphing, generative growth, physics-based movement |
| Anti-Polish / Raw Aesthetic | Creative portfolios, artist sites, indie brands, handmade products, authentic storytelling, editorial | Corporate enterprise, fintech, healthcare, government, polished SaaS | No smooth transitions, hand-drawn animations, paper texture overlays, jitter effects, sketch reveal |
| Tactile Digital / Deformable UI | Modern mobile apps, playful brands, entertainment, gaming UI, consumer products, interactive demos | Enterprise software, data dashboards, accessibility-critical, professional tools | Press deformation (scale + squish), bounce-back (cubic-bezier), material response, haptic-like feedback, spring physics |
| Nature Distilled | Wellness brands, sustainable products, artisan goods, organic food, spa/beauty, home decor | Tech startups, gaming, nightlife, corporate finance, high-energy brands | Subtle parallax, natural easing (ease-out), texture overlays, grain effects, soft shadows |
| Interactive Cursor Design | Creative portfolios, interactive experiences, agency sites, product showcases, gaming, entertainment | Mobile-first (no cursor), accessibility-critical, data-heavy dashboards, forms | Cursor scale on hover, magnetic pull to elements, cursor morphing, trail effects, blend mode cursors, click feedback |
| Voice-First Multimodal | Voice assistants, accessibility apps, hands-free tools, smart home, automotive UI, cooking apps | Visual-heavy content, data entry, complex forms, noisy environments | Voice waveform visualization, listening pulse, processing spinner, speak animation, smooth transitions |
| 3D Product Preview | E-commerce, furniture, fashion, automotive, electronics, jewelry, product configurators | Content-heavy sites, blogs, dashboards, low-bandwidth, accessibility-critical | Drag-to-rotate, pinch-to-zoom, spin animation, AR placement, material switching, smooth orbit controls |
| Editorial Grid / Magazine | News sites, blogs, magazines, editorial content, long-form articles, journalism, publishing | Dashboards, apps, e-commerce catalogs, real-time data, short-form content | Smooth scroll, reveal on scroll, parallax images, text animations, page-flip transitions |
| Vintage Analog / Retro Film | Photography portfolios, music/vinyl brands, vintage fashion, nostalgia marketing, film industry, cafes | Modern tech, SaaS, healthcare, children's apps, corporate enterprise | Film grain overlay, VHS tracking effect, polaroid shake, fade-in transitions, light leak animations |

## Font pairings
For Chinese-only screens skip this table and use the system stack.

| Name | Heading | Body | Mood | Best for |
|---|---|---|---|---|
| Classic Elegant | Playfair Display | Inter | elegant, luxury, sophisticated, timeless, premium, editorial | Luxury brands, fashion, spa, beauty, editorial, magazines, high-end e-commerce |
| Modern Professional | Poppins | Open Sans | modern, professional, clean, corporate, friendly, approachable | SaaS, corporate sites, business apps, startups, professional services |
| Tech Startup | Space Grotesk | DM Sans | tech, startup, modern, innovative, bold, futuristic | Tech companies, startups, SaaS, developer tools, AI products |
| Editorial Classic | Cormorant Garamond | Libre Baskerville | editorial, classic, literary, traditional, refined, bookish | Publishing, blogs, news sites, literary magazines, book covers |
| Minimal Swiss | Inter | Inter | minimal, clean, swiss, functional, neutral, professional | Dashboards, admin panels, documentation, enterprise apps, design systems |
| Playful Creative | Fredoka | Nunito | playful, friendly, fun, creative, warm, approachable | Children's apps, educational, gaming, creative tools, entertainment |
| Bold Statement | Bebas Neue | Source Sans 3 | bold, impactful, strong, dramatic, modern, headlines | Marketing sites, portfolios, agencies, event pages, sports |
| Wellness Calm | Lora | Raleway | calm, wellness, health, relaxing, natural, organic | Health apps, wellness, spa, meditation, yoga, organic brands |
| Developer Mono | JetBrains Mono | IBM Plex Sans | code, developer, technical, precise, functional, hacker | Developer tools, documentation, code editors, tech blogs, CLI apps |
| Retro Vintage | Abril Fatface | Merriweather | retro, vintage, nostalgic, dramatic, decorative, bold | Vintage brands, breweries, restaurants, creative portfolios, posters |
| Geometric Modern | Outfit | Work Sans | geometric, modern, clean, balanced, contemporary, versatile | General purpose, portfolios, agencies, modern brands, landing pages |
| Luxury Serif | Cormorant | Montserrat | luxury, high-end, fashion, elegant, refined, premium | Fashion brands, luxury e-commerce, jewelry, high-end services |
| Friendly SaaS | Plus Jakarta Sans | Plus Jakarta Sans | friendly, modern, saas, clean, approachable, professional | SaaS products, web apps, dashboards, B2B, productivity tools |
| News Editorial | Newsreader | Roboto | news, editorial, journalism, trustworthy, readable, informative | News sites, blogs, magazines, journalism, content-heavy sites |
| Handwritten Charm | Caveat | Quicksand | handwritten, personal, friendly, casual, warm, charming | Personal blogs, invitations, creative portfolios, lifestyle brands |
| Corporate Trust | Lexend | Source Sans 3 | corporate, trustworthy, accessible, readable, professional, clean | Enterprise, government, healthcare, finance, accessibility-focused |
| Brutalist Raw | Space Mono | Space Mono | brutalist, raw, technical, monospace, minimal, stark | Brutalist designs, developer portfolios, experimental, tech art |
| Fashion Forward | Syne | Manrope | fashion, avant-garde, creative, bold, artistic, edgy | Fashion brands, creative agencies, art galleries, design studios |
| Soft Rounded | Varela Round | Nunito Sans | soft, rounded, friendly, approachable, warm, gentle | Children's products, pet apps, friendly brands, wellness, soft UI |
| Premium Sans (DM Sans) | DM Sans | DM Sans | premium, modern, clean, sophisticated, versatile, balanced | Premium brands, modern agencies, SaaS, portfolios, startups |
| Vietnamese Friendly | Be Vietnam Pro | Noto Sans | vietnamese, international, readable, clean, multilingual, accessible | Vietnamese sites, multilingual apps, international products |
| Japanese Elegant | Noto Serif JP | Noto Sans JP | japanese, elegant, traditional, modern, multilingual, readable | Japanese sites, Japanese restaurants, cultural sites, anime/manga |
| Korean Modern | Noto Sans KR | Noto Sans KR | korean, modern, clean, professional, multilingual, readable | Korean sites, K-beauty, K-pop, Korean businesses, multilingual |
| Chinese Traditional | Noto Serif TC | Noto Sans TC | chinese, traditional, elegant, cultural, multilingual, readable | Traditional Chinese sites, cultural content, Taiwan/Hong Kong markets |
| Chinese Simplified | Noto Sans SC | Noto Sans SC | chinese, simplified, modern, professional, multilingual, readable | Simplified Chinese sites, mainland China market, business apps |
| Arabic Elegant | Noto Naskh Arabic | Noto Sans Arabic | arabic, elegant, traditional, cultural, RTL, readable | Arabic sites, Middle East market, Islamic content, bilingual sites |
| Thai Modern | Noto Sans Thai | Noto Sans Thai | thai, modern, readable, clean, multilingual, accessible | Thai sites, Southeast Asia, tourism, Thai restaurants |
| Hebrew Modern | Noto Sans Hebrew | Noto Sans Hebrew | hebrew, modern, RTL, clean, professional, readable | Hebrew sites, Israeli market, Jewish content, bilingual sites |
| Legal Professional | EB Garamond | Lato | legal, professional, traditional, trustworthy, formal, authoritative | Law firms, legal services, contracts, formal documents, government |
| Medical Clean | Figtree | Noto Sans | medical, clean, accessible, professional, healthcare, trustworthy | Healthcare, medical clinics, pharma, health apps, accessibility |
| Financial Trust | IBM Plex Sans | IBM Plex Sans | financial, trustworthy, professional, corporate, banking, serious | Banks, finance, insurance, investment, fintech, enterprise |
| Real Estate Luxury | Cinzel | Josefin Sans | real estate, luxury, elegant, sophisticated, property, premium | Real estate, luxury properties, architecture, interior design |
| Restaurant Menu | Playfair Display SC | Karla | restaurant, menu, culinary, elegant, foodie, hospitality | Restaurants, cafes, food blogs, culinary, hospitality |
| Art Deco | Poiret One | Didact Gothic | art deco, vintage, 1920s, elegant, decorative, gatsby | Vintage events, art deco themes, luxury hotels, classic cocktails |
| Magazine Style | Libre Bodoni | Public Sans | magazine, editorial, publishing, refined, journalism, print | Magazines, online publications, editorial content, journalism |
| Crypto/Web3 | Orbitron | Exo 2 | crypto, web3, futuristic, tech, blockchain, digital | Crypto platforms, NFT, blockchain, web3, futuristic tech |
| Gaming Bold | Russo One | Chakra Petch | gaming, bold, action, esports, competitive, energetic | Gaming, esports, action games, competitive sports, entertainment |
| Indie/Craft | Amatic SC | Cabin | indie, craft, handmade, artisan, organic, creative | Craft brands, indie products, artisan, handmade, organic products |
| Startup Bold (Outfit + Rubik) | Outfit | Rubik | startup, bold, modern, innovative, confident, dynamic | Startups, pitch decks, product launches, bold brands |
| E-commerce Clean | Rubik | Nunito Sans | ecommerce, clean, shopping, product, retail, conversion | E-commerce, online stores, product pages, retail, shopping |
| Academic/Research | Crimson Pro | Atkinson Hyperlegible | academic, research, scholarly, accessible, readable, educational | Universities, research papers, academic journals, educational |
| Dashboard Data | Fira Code | Fira Sans | dashboard, data, analytics, code, technical, precise | Dashboards, analytics, data visualization, admin panels |
| Music/Entertainment | Righteous | Poppins | music, entertainment, fun, energetic, bold, performance | Music platforms, entertainment, events, festivals, performers |
| Minimalist Portfolio | Archivo | Space Grotesk | minimal, portfolio, designer, creative, clean, artistic | Design portfolios, creative professionals, minimalist brands |
| Kids/Education | Baloo 2 | Comic Neue | kids, education, playful, friendly, colorful, learning | Children's apps, educational games, kid-friendly content |
| Wedding/Romance | Great Vibes | Cormorant Infant | wedding, romance, elegant, script, invitation, feminine | Wedding sites, invitations, romantic brands, bridal |
| Science/Tech | Exo | Roboto Mono | science, technology, research, data, futuristic, precise | Science, research, tech documentation, data-heavy sites |
| Accessibility First | Atkinson Hyperlegible | Atkinson Hyperlegible | accessible, readable, inclusive, WCAG, dyslexia-friendly, clear | Accessibility-critical sites, government, healthcare, inclusive design |
| Sports/Fitness | Barlow Condensed | Barlow | sports, fitness, athletic, energetic, condensed, action | Sports, fitness, gyms, athletic brands, competition |
| Luxury Minimalist | Bodoni Moda | Jost | luxury, minimalist, high-end, sophisticated, refined, premium | Luxury minimalist brands, high-end fashion, premium products |
| Tech/HUD Mono | Share Tech Mono | Fira Code | tech, futuristic, hud, sci-fi, data, monospaced, precise | Sci-fi interfaces, developer tools, cybersecurity, dashboards |
| Pixel Retro | Press Start 2P | VT323 | pixel, retro, gaming, 8-bit, nostalgic, arcade | Pixel art games, retro websites, creative portfolios |
| Neubrutalist Bold | Lexend Mega | Public Sans | bold, neubrutalist, loud, strong, geometric, quirky | Neubrutalist designs, Gen Z brands, bold marketing |
| Academic/Archival | EB Garamond | Crimson Text | academic, old-school, university, research, serious, traditional | University sites, archives, research papers, history |
| Spatial Clear | Inter | Inter | spatial, legible, glass, system, clean, neutral | Spatial computing, AR/VR, glassmorphism interfaces |
| Kinetic Motion | Syncopate | Space Mono | kinetic, motion, futuristic, speed, wide, tech | Music festivals, automotive, high-energy brands |
| Gen Z Brutal | Anton | Epilogue | brutal, loud, shouty, meme, internet, bold | Gen Z marketing, streetwear, viral campaigns |
| Bauhaus Geometric | Outfit | Outfit | bauhaus, geometric, constructivist, bold, uppercase, architectural, mechanical, poster, tactile | Bauhaus mobile apps, bold editorial mobile, design-forward branding apps, art/culture platforms |
| Minimalist Monochrome Editorial | Playfair Display | Source Serif 4 | monochrome, editorial, austere, typographic, pocket manifesto, luxury, high contrast, brutalist mobile | Luxury fashion mobile apps, editorial publications, digital exhibitions, portfolio apps, high-contrast e-reader aesthetics |
| Modern Dark Cinema (Inter System) | Inter | Inter | dark, cinematic, technical, precision, clean, premium, developer, professional, high-end utility | Developer tools, fintech/trading, AI dashboards, streaming platforms, high-end productivity apps |
| SaaS Mobile Boutique (Calistoga + Inter) | Calistoga | Inter | saas, boutique, electric, warm, editorial, bold, premium, fintech, business, dual font, human warmth | B2B SaaS mobile, fintech apps, analytics dashboards, marketing tools, operations platforms |
| Terminal CLI Monospace | JetBrains Mono | JetBrains Mono | terminal, cli, hacker, monospace, matrix, developer, retro-future, command line, precision, OLED | Developer tools, Web3/blockchain apps, hacker aesthetic, sci-fi games, ARG, security tools, geek-culture portfolios |
| Kinetic Brutalism (Space Grotesk) | Space Grotesk | Space Grotesk | kinetic, brutalist, aggressive, uppercase, oversized, display, motion, street, bold, high-energy, zine | Music/culture apps, sports platforms, brand flagship mobile, performance dashboards, underground product drops |
| Flat Design Mobile (System Bold) | Inter | Inter | flat, clean, system, bold, geometric, cross-platform, icon, poster, minimal, functional, responsive | Cross-platform apps, dashboards, system UI, onboarding, marketing pages, informational apps, icon-heavy interfaces |
| Material You MD3 (Roboto System) | Roboto | Roboto | material design 3, md3, android, google, tonal, friendly, rounded, accessible, adaptive | Android apps, cross-platform tools, productivity software, data-heavy B2B dashboards, enterprise mobile |
| Neo Brutalism Mobile (Space Grotesk Bold) | Space Grotesk | Space Grotesk | neo brutalism, pop art, loud, bold, heavy, stickers, mechanical, high contrast, cream, gen-z | Creative tools, Gen-Z marketing, e-commerce for youth culture, content portfolios, collage-style apps |
| Bold Typography Mobile (Inter Poster) | Inter | Playfair Display | bold typography, editorial, poster, near-black, vermillion, luxury, type-as-hero, manifesto, high-contrast | Creative brand flagships, reading platforms, event apps, flash pages, luxury mobile experiences |
| Academia Mobile (Cormorant + Crimson + Cinzel) | Cormorant Garamond | Crimson Pro | academia, library, mahogany, parchment, brass, scholarly, prestige, antique, victorian, leather | Knowledge management apps, scholarly reading tools, personal brand portfolios, RPG games, cultural community platforms |
| Cyberpunk Mobile (Orbitron + JetBrains Mono) | Orbitron | JetBrains Mono | cyberpunk, neon, glitch, hud, sci-fi, dark, matrix green, magenta, chamfered, tactical | Gaming companion apps, fintech/crypto, data visualization, dark brand apps, cyberpunk narrative games |
| Web3 Bitcoin DeFi (Space Grotesk + Inter + Mono) | Space Grotesk | Inter | web3, bitcoin, defi, digital gold, fintech, crypto, trustless, luminescent, precision, dark | DeFi protocols and wallets, NFT platforms, metaverse social apps, high-tech brand landing pages |
| Claymorphism Mobile (Nunito + DM Sans) | Nunito | DM Sans | claymorphism, clay, rounded, playful, candy, bubbly, soft, 3d, children, education, tactile, spring, nunito, dm sans | Children education apps, teen social, brand mascot apps, creative tools, fintech gamification |
| Enterprise SaaS Mobile (Plus Jakarta Sans) | Plus Jakarta Sans | Plus Jakarta Sans | enterprise, saas, b2b, professional, indigo, modern, approachable, legible, ios dynamic type, android scaling | B2B SaaS apps, productivity tools, government and finance mobile apps, admin dashboards, enterprise onboarding |
| Sketch Hand-Drawn Mobile (Kalam + Patrick Hand) | Kalam | Patrick Hand | sketch, hand-drawn, handwriting, human, imperfect, organic, paper, kalam, patrick hand, education, journal, creative | Journaling apps, prototype tools, children's picturebook apps, creative platforms, gamified puzzle apps |
| Neumorphism Mobile (Plus Jakarta Sans + System) | Plus Jakarta Sans | Plus Jakarta Sans | neumorphism, soft ui, monochromatic, cool grey, minimal, physical, depth, ceramic, system font, utility | Smart home controls, minimal tools, aesthetic dashboards, health monitors, brand showcase pages |


---

## Source and license

Adapted from ui-ux-pro-max-skill (https://github.com/nextlevelbuilder/ui-ux-pro-max-skill, commit c5bf3c9af749).

```text
MIT License

Copyright (c) 2024 Next Level Builder

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
