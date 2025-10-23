# Contributing to @gugupy/adminjs-keycloak

Thank you for your interest in contributing to this project! This document provides information about the development setup and guidelines.

## Development Setup

This project uses ESLint and Prettier for code quality and formatting.

### Prerequisites

- Node.js (latest LTS version recommended)
- npm

### Getting Started

1. Clone the repository
2. Install dependencies:

   ```bash
   npm install
   ```

### Available Scripts

- `npm run build` - Build the TypeScript project
- `npm run lint` - Run ESLint to check for linting issues
- `npm run lint:fix` - Run ESLint and automatically fix issues
- `npm run format` - Format code with Prettier
- `npm run format:check` - Check if code is formatted with Prettier
- `npm run check` - Run both linting and format checking
- `npm run fix` - Run both lint:fix and format

### Code Quality Tools

- **ESLint**: Configured with TypeScript support and recommended rules
- **Prettier**: Configured for consistent code formatting
- **Husky**: Git hooks for automated quality checks
- **lint-staged**: Run linters on staged files only

### Pre-commit Hooks

The project is configured with pre-commit hooks that will automatically:

1. Run ESLint with auto-fix on staged TypeScript files
2. Format code with Prettier
3. Add formatted files back to the commit

This ensures consistent code quality across all contributions.

### Development Workflow

1. Make your changes
2. Run `npm run check` to verify linting and formatting
3. Run `npm run build` to ensure TypeScript compilation works
4. Commit your changes (pre-commit hooks will run automatically)

### Code Style

This project follows these conventions:

- Use TypeScript for all source code
- Follow the ESLint and Prettier configurations
- Use meaningful variable and function names
- Add JSDoc comments for public APIs
- Keep functions focused and modular

## Project Structure

```text
src/
├── helpers.ts        # Token and userinfo helpers
├── urls.ts           # URL builder for Keycloak endpoints
├── types.ts          # TypeScript type definitions
├── provider.ts       # KeycloakAuthProvider implementation
├── errors.ts         # KeycloakError class
└── index.ts          # Package entry point / default export
```

## Submitting Changes

1. Fork the repository
2. Create a feature branch
3. Make your changes following the development workflow above
4. Submit a pull request with a clear description of your changes

## Questions?

Feel free to open an issue if you have questions about contributing to this project.
