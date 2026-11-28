# BiMasa design system

Generated with UI/UX Pro Max using the social tabletop gaming profile, then curated for BiMasa. The generator proposed an action-oriented esports palette, a feature showcase, and a tactile 3D direction. BiMasa uses layered tabletop illustrations, a two-choice lobby, and quieter interaction transitions. The age eligibility gate and private-room controls appear on demand. The theme and content are original to BiMasa.

## Identity

Use a round shared-table mark with a speech tail and two opposing place marks. Hero artwork depicts a familiar evening tabletop in illustrated greens, ivory, and muted terracotta. Okey artwork uses wooden racks and engraved tiles. Renk uses original rounded color cards with separate geometric suit marks. Illustrations support a recognizable game silhouette, including at phone widths.

## Tokens

| Semantic token | Dark | Light |
|---|---|---|
| Background | #111914 | #F5F2E8 |
| Surface | #19241D | #FFFCF1 |
| Elevated surface | #202C24 | #EBE9DD |
| Table felt | #254638 | #35614A |
| Primary text | #F8EFDC | #19241D |
| Muted text | #A8B7A8 | #4F6154 |
| Border | #35443A | #C3CCC0 |
| Interactive border | #788A7D | #677A6A |
| Accent | #C2EC9B | #31543C |
| On accent | #152017 | #FFFFFF |
| Focus | #DEEE9E | #365C3E |
| Danger text | #FFD0C4 | #8F3424 |

Use darker inlaid shades, fine inset accents and offset shadows for table objects. Use the interactive border around standalone inputs. Card suit shape and visible name reinforce hue. Tile numbers, suit marks and accessible labels carry meaning independently of color.

- Display and body use Manrope with Latin Extended and system fallback. Headings use 750–800 weight. The hero editorial accent is italic Georgia. Base UI text is 16px with 1.5 line height. Metadata uses 13–14px and tabular figures when numerical.
- Space scale in pixels is 4, 8, 12, 16, 24, 32, 40, 56, 72. Use 8px between neighboring action targets.
- Radius scale is 8px for buttons and inputs, 12px for auxiliary surfaces, 16px for illustrations and table regions, and pills for segmented or status controls.
- Motion uses 140ms press feedback, 200ms sheet and focus transitions, and up to 260ms for dealing and discards. Prefer transform and opacity. Reduced motion renders the final position immediately.
- Page gutters are 16px at 320–599px, 24px at 600–959px and 32px from 960px. Max content width is 1240px. Use safe-area insets and fluid inline layouts.

## Interaction checks

The UI/UX Pro Max searches confirmed visible modal focus, unobscured focused elements, keyboard and single-pointer alternatives to dragging, reduced motion, 8px spacing, appropriate on-screen keyboard hints and mobile-first layout. Use semantic headings, live status regions for changes, named icon buttons, explicit input labels, 44px practical hit targets and language-aware UI. Test 320, 360, 390, 430, 768 and 1440px, including landscape and an open mobile keyboard.

## Tabletop interaction system

Rotate seat positions around the local player. The local seat is south, the opposite seat north, and remaining opponents occupy the felt edges. At phone widths, side seats shift below the piles to give them their own row without reducing touch targets. Partnership and reconnect labels supplement color indicators. The table surface has a deeper felt and an inset wood border. Played pieces and the local rack keep their established suit and color language.

In a wide layout a compact Renk hand follows a shallow fan. Expanded or scrollable representations keep all pieces inspectable. Show the exact piece count as a stable reference while the user scrolls. Okey arrangement history is rack-local and invalidates after any inventory change. Grouping is a visual suggestion. Only the authoritative engine validates a finish. Use short transform and opacity cues that can be skipped under reduced motion, and play decisive sounds after the server accepts an action.

Keep the Aftergame conversation as the primary action where it is available. Present Table Connection as a distinct optional step with explicit reciprocal disclosure and a quiet visual treatment. Give mobile chat a live preview, quick reply, and a turn cue that follows the active table state. Personal question dismissal must preserve the shared conversation.
