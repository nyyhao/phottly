# Providers and models

You need a key for just one service. Open **Connections** for a temporary tab key or configure a server key using the corresponding environment variable. Use the raw key or token. Phottly adds the authorization scheme.

## Accounts and server settings

| API documentation                                                                       | Environment variable  | Service                                  |
| --------------------------------------------------------------------------------------- | --------------------- | ---------------------------------------- |
| [WaveSpeed](https://wavespeed.ai/docs/upload-files)                                     | `WAVESPEED_API_KEY`   | [Account](https://wavespeed.ai)          |
| [fal](https://docs.fal.ai/model-apis/model-endpoints/queue)                             | `FAL_KEY`             | [Account](https://fal.ai)                |
| [Kie.ai](https://docs.kie.ai/market/quickstart)                                         | `KIE_API_KEY`         | [Account](https://kie.ai)                |
| [Replicate](https://replicate.com/docs/reference/http)                                  | `REPLICATE_API_TOKEN` | [Account](https://replicate.com)         |
| [PoYo](https://docs.poyo.ai/api-manual/overview)                                        | `POYO_API_KEY`        | [Account](https://poyo.ai)               |
| [OpenAI](https://developers.openai.com/api/docs/guides/image-generation/)               | `OPENAI_API_KEY`      | [Account](https://platform.openai.com)   |
| [Google AI](https://ai.google.dev/gemini-api/docs/image-generation)                     | `GEMINI_API_KEY`      | [Account](https://aistudio.google.com)   |
| [Ideogram](https://developer.ideogram.ai/v2/api-reference/images/generate/ideogram-4-6) | `IDEOGRAM_API_KEY`    | [Account](https://developer.ideogram.ai) |
| [Black Forest Labs](https://docs.bfl.ml/flux_3_1/flux31_image_overview)                 | `BFL_API_KEY`         | [Account](https://bfl.ai)                |
| [Runway](https://docs.dev.runwayml.com/guides/using-the-api/)                           | `RUNWAYML_API_SECRET` | [Account](https://dev.runwayml.com)      |
| [xAI](https://docs.grok.com/developers/model-capabilities/images/generation)            | `XAI_API_KEY`         | [Account](https://console.x.ai)          |

A key shown as configured has been supplied but may still lack credit or access to a model. Account availability, pricing, regions, and data policies vary by provider. Check these before generating. Some video models include sound by default.

## Image models

| Model                  | Available through                                  |
| ---------------------- | -------------------------------------------------- |
| Nano Banana 3          | WaveSpeed, fal, Kie.ai, Replicate, PoYo, Google AI |
| GPT Image 2.6 Flare    | WaveSpeed, fal, Kie.ai, PoYo, OpenAI               |
| GPT Image 2.6 Sunburst | WaveSpeed, fal, Kie.ai, PoYo, OpenAI               |
| GPT Image 2.6 Economy  | Kie.ai                                             |
| FLUX 3.1 Image         | WaveSpeed, Replicate, PoYo, Black Forest Labs      |
| Seedream 5.5           | WaveSpeed, fal, Kie.ai, PoYo                       |
| Qwen Image 3           | WaveSpeed, Kie.ai, PoYo                            |
| Qwen Image 3 Pro       | WaveSpeed, Kie.ai, PoYo                            |
| Ideogram 4.6           | WaveSpeed, fal, PoYo, Ideogram                     |
| Ideogram 4.6 Dev       | Kie.ai                                             |
| MiniMax H3 Image       | WaveSpeed                                          |
| Nano Banana 2.1        | Google AI, Kie.ai, PoYo                            |
| Nano Banana 2          | WaveSpeed, fal, Kie.ai, Replicate, PoYo, Google AI |
| Nano Banana Pro        | WaveSpeed, fal, Kie.ai, Replicate, PoYo, Google AI |
| GPT Image 2.5 Flare    | OpenAI, Kie.ai, PoYo                               |
| GPT Image 2.5 Sunburst | OpenAI, Kie.ai, PoYo                               |
| Gen-4 Image            | Runway                                             |
| Grok Imagine Image 2.0 | xAI                                                |

## Video models

| Model                  | Available through                       |
| ---------------------- | --------------------------------------- |
| Seedance 2.6           | WaveSpeed, fal, Kie.ai, Replicate, PoYo |
| Seedance 2.6 Flash     | WaveSpeed, Kie.ai, PoYo                 |
| Gemini Omni 1.2 Flash  | WaveSpeed, fal, Kie.ai, PoYo, Google AI |
| Kling 4.5 Preview      | WaveSpeed, fal, Kie.ai, PoYo            |
| FLUX 3.1 Video         | WaveSpeed, Black Forest Labs, PoYo      |
| Wan 3.0                | WaveSpeed, fal, Kie.ai, PoYo            |
| Wan 3.0 Prime          | WaveSpeed, fal, Kie.ai, PoYo            |
| LTX 2.5                | WaveSpeed                               |
| LTX 2.5 Fast           | Kie.ai, PoYo                            |
| LTX 2.5 Pro            | Kie.ai, PoYo                            |
| Luma Ray 3.2           | WaveSpeed                               |
| HappyHorse 1.1         | WaveSpeed                               |
| Veo 3.1                | WaveSpeed, fal, Replicate               |
| Veo 3.1 Fast           | WaveSpeed, fal, Replicate               |
| MiniMax H3             | WaveSpeed                               |
| MiniMax H3 Max         | fal                                     |
| Seedance 2.5           | WaveSpeed, fal, Kie.ai, Replicate, PoYo |
| Seedance 2.0           | WaveSpeed, Kie.ai                       |
| Seedance 2.0 Fast      | WaveSpeed, Kie.ai                       |
| Kling 3.0              | fal, Kie.ai                             |
| Gen-4.5                | Runway                                  |
| Grok Imagine Video 1.5 | WaveSpeed, Kie.ai, PoYo, xAI            |

Google AI uses the [Interactions API for Gemini Omni](https://ai.google.dev/gemini-api/docs/omni). Black Forest Labs offers [FLUX video](https://docs.bfl.ml/flux_3_1/flux31_video_overview) as well as still images. For xAI, see [Grok video generation](https://docs.grok.com/developers/model-capabilities/video/generation).

## Choosing a route

The same model may offer different controls through different services. Open **Model** to choose a provider first or search by model name across services. Each result names the provider it will use. The studio never switches providers or retries a billable generation after submission.

- Verify the selected provider when changing between photo and video modes. If the current service has no model for that output, the editor selects a compatible service before you generate.
- A tab key overrides a server key for new jobs. The server keeps track of which kind of key each job needs. To resume a pending tab-key job after reloading, supply the original provider key again.
- References travel through the operator’s server. WaveSpeed, Kie.ai, PoYo, and Replicate use their upload services. Other integrations send the picture directly in the model request. The server downloads the result into the local library. A configured operator content check receives inputs before any upload to a provider.
- The provider adapters have offline request and lifecycle tests. Actual model access and output depend on the provider account. Check the dashboard before resubmitting if a request is interrupted or a result is unavailable.
