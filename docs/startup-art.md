# Optional startup illustration

During the dashboard’s initial sign-in check, the timer card can show the cat astronaut. The rest of the dashboard is already visible. Once identity is known, the timer mounts immediately beneath a short fade. There is no minimum wait, external image request, animation on a cached tab switch, or change to the compact alarm. Reduced-motion visitors see a still image.

The optional illustration is [Cat astronaut (Rafiki) by Storyset](https://storyset.com/illustration/cat-astronaut/rafiki). Follow the [Storyset terms](https://storyset.com/terms) for your website use. Neither the original SVG nor a derivative image is included in this repository. The fallback without configuration is text only.

**For a website using an authorized copy:** export a small transparent, flattened WebP from the selected illustration, about 176 × 155 px. In the deployment’s **build environment**, set `FOCUSFLOW_LOADING_CAT_WEBP_BASE64` to the raw base64 of this WebP, without a data-URL prefix. Keep the value under 24 KiB; never store the image or value in a commit, a public repository variable, or a README. For a local test put the value in an ignored `.env.local`. Rebuild after changing it.

The value contains only display pixels, not credentials: the compiled website embeds those pixels so it can show them without another network request. Do not supply sensitive data. Keep the visible linked Storyset credit beside the illustration and in the dashboard footer. Do not republish the asset or offer it as a separate download.
