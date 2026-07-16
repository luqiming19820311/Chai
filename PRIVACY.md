# Privacy Policy — 掰it

Last updated: 2026-03-02

## Summary

掰it is a browser extension with no developer-operated backend. Learning data stays on your device. If you enable LLM analysis, the selected sentence and your API credentials are sent directly to the provider you configure.

## Data Storage

All data is stored locally on your device using Chrome's built-in storage APIs (chrome.storage and IndexedDB):

- **API Key**: Your LLM API key is stored in `chrome.storage.local`, not browser sync storage. It is used only to authenticate requests sent directly to the LLM provider you choose and is never sent to us.
- **Learning Data**: Your vocabulary records, chunking history, and learning progress are stored locally in IndexedDB. None of this data leaves your device.
- **Preferences**: Non-secret settings may use `chrome.storage.sync` and can be synchronized by Chrome when browser sync is enabled.

## Network Requests

LLM analysis requests go directly from your browser to the provider you select (for example Gemini, OpenAI, DeepSeek, Qwen, or Kimi). The sentence being analyzed is included in that request. No data is sent to a server owned or operated by us.

## Third Parties

This extension does not use analytics, tracking, advertising, or any third-party services.

## Open Source

This extension is open source under the MIT License. You can inspect the full source code at: https://github.com/CapeAga/bai-it

## Contact

If you have questions about this privacy policy, please open an issue on the GitHub repository.
