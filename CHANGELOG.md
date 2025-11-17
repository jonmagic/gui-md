# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-11-16

### Added

- **Markdown Navigator Custom Editor**: VS Code extension that transforms `.gui.md` files into interactive, hierarchical navigation interfaces
- **Three-pane GUI Layout**:
  - Top-level categories rendered as tabs
  - Subcategories displayed in a collapsible sidebar
  - Detailed content shown in the main content area
- **GitHub Flavored Markdown Support**: Full compatibility with GFM syntax for flexible content authoring
- **Custom Editor Registration**: Seamless integration with VS Code's custom editor API for `.gui.md` files
- **TypeScript Implementation**: Full type-safe codebase with strict mode enabled
- **Comprehensive Testing**: Unit and integration tests for parser, UI components, and extension activation
- **Development Tools**:
  - Bun for fast builds and package management
  - Watch mode for development (`bun run dev`)
  - Test suite with coverage support (`bun test`)
  - CommonJS output for VS Code compatibility

### Features

- Open `.gui.md` files with the Markdown Navigator editor
- Automatic parsing of hierarchical markdown structure
- Interactive navigation between categories and sections
- Responsive webview-based UI

### Technical Details

- Requires VS Code 1.100.0+
- Built with TypeScript, Bun, and VS Code Extension API
- Tested with Bun test runner and VS Code test environment
- Source maps generated for debugging
