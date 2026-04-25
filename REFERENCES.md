# References — Responsive C4 Renderer

## Visual Notation Theory

- **Moody, Daniel L. (2009)** — "The 'Physics' of Notations: Toward a Scientific Basis for Constructing Visual Notations in Software Engineering." *IEEE Transactions on Software Engineering*, 35(6), 756-779. [IEEE Xplore](https://ieeexplore.ieee.org/document/5353439/)
  - Nine principles for cognitively effective visual notations
  - Key principles applied: Semiotic Clarity, Complexity Management, Cognitive Fit, Cognitive Integration
  - Informs: responsive layout decisions, symbol system design, multi-audience view strategy

## Diagram Layout

- **Railroad Diagram Automatic Layout (2025)** — [arXiv:2509.15834](https://arxiv.org/html/2509.15834)
  - Three-step compilation: vertical alignment → line wrapping to target width → horizontal justification
  - Directly applicable to narrow-viewport layout with parallel branches

- **tabatkins/railroad-diagrams** — [GitHub](https://github.com/tabatkins/railroad-diagrams)
  - Reference implementation for railroad syntax diagram notation (JS + SVG)
  - Bracket notation for parallel branches

## C4 Model

- **Simon Brown** — [C4 Model](https://c4model.com/)
  - System Context, Container, Component, Code — four levels of zoom
  - Notation-independent, tooling-independent

- **Structurizr** — [structurizr.com](https://structurizr.com/)
  - Architecture-as-Code via DSL → workspace.json → views
  - One model, multiple views philosophy
