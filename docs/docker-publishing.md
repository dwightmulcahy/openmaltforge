# DockerHub publishing

The Multi-architecture Docker workflow validates linux/amd64 and linux/arm64 builds on pull requests and main. No registry credentials are used for these validation builds. A push of a stable vMAJOR.MINOR.PATCH tag can publish only if the tagged commit is reachable from main and its six existing CI/smoke checks have succeeded. The workflow itself also requires successful multi-architecture build validation. Publishing is restricted to the exact version tag; moving aliases are intentionally deferred to the release workflow to avoid older releases overwriting newer tags.

Configure repository Actions variables DOCKERHUB_USERNAME and optionally DOCKERHUB_REPO (namespace/repository), and secret DOCKERHUB_TOKEN with write access to the intended DockerHub repository. Default image is DOCKERHUB_USERNAME/openmaltforge. Never put the token in repository files. A missing or invalid configuration fails publishing rather than silently publishing elsewhere.

No tag or registry push is needed to test the pull request. Build validation uses QEMU for foreign architecture builds; it does not establish native ARM64 runtime or QNAP hardware compatibility. Actual registry publication requires an explicitly authorized release tag and configured credentials. Existing single-user Docker restrictions still apply.
