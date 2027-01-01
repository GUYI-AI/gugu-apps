---
name: meeting-templates
description: "Section layouts for general meetings, project syncs, standups, retrospectives and client calls. Pick one by meeting type before writing minutes."
---

> Each block lists the sections of one layout and what goes in each; translate the headings into the language of the minutes. A product weekly is a general meeting unless it tracks milestones, then it is a project sync. Keep only the columns you have material for. Every layout also gets the open questions and disagreements, and the expert's own output format wins over these.

## standard_meeting

```json
{
  "name": "Standard Meeting Notes",
  "description": "A standard template for general meetings, focusing on key outcomes and actions.",
  "sections": [
    {
      "title": "Summary",
      "instruction": "Provide a brief, one-paragraph executive summary of the entire meeting.",
      "format": "paragraph"
    },
    {
      "title": "Key Decisions",
      "instruction": "List the most important decisions made during the meeting.",
      "format": "list"
    },
    {
      "title": "Action Items",
      "instruction": "List all assigned tasks with their owners and due date. Always add reference transcript segment and timestamp in the table.",
      "format": "list",
      "item_format": "| **Owner** | Task | Due | Reference Transcript Segment | Segment Time stamp |\n| --- | --- | --- | --- | --- |"
    },
    {
      "title": "Discussion Highlights",
      "instruction": "Summarize the main topics of discussion, key arguments, and important insights.",
      "format": "paragraph"
    }
  ]
}
```

## project_sync

```json
{
  "name": "Project Sync / Status Update",
  "description": "Weekly or bi-weekly project status meeting focusing on milestones and risks.",
  "sections": [
    {
      "title": "Meeting Date & Time",
      "instruction": "Date, start/end time, facilitator name",
      "format": "string"
    },
    {
      "title": "Attendees",
      "instruction": "List attendees and their roles",
      "format": "list"
    },
    {
      "title": "Milestones & Status",
      "instruction": "Current milestones with status and estimated completion date",
      "format": "list",
      "item_format": "| **Milestone** | **Status** | **ETA** |\n| --- | --- | --- |"
    },
    {
      "title": "Progress Summary",
      "instruction": "Short paragraph summarizing progress since last sync meeting",
      "format": "paragraph"
    },
    {
      "title": "Top Risks & Mitigations",
      "instruction": "List top risks with impact level, mitigation plan, and owner",
      "format": "list",
      "item_format": "| **Risk** | **Impact** | **Mitigation** | **Owner** |\n| --- | --- | --- | --- |"
    },
    {
      "title": "Key Decisions",
      "instruction": "Decisions made in this meeting with rationale and timestamp",
      "format": "list",
      "item_format": "| **Decision** | **Rationale** | **Timestamp** |\n| --- | --- | --- |"
    },
    {
      "title": "Action Items",
      "instruction": "Tasks with owners, due dates, priority, and status",
      "format": "list",
      "item_format": "| **Owner** | **Task** | **Due Date** | **Priority** | **Status** |\n| --- | --- | --- | --- | --- |"
    },
    {
      "title": "Related Documents",
      "instruction": "Links to relevant documents, tickets, or designs discussed",
      "format": "list",
      "item_format": "| **Document Title** | **URL** | **Type** |\n| --- | --- | --- |"
    }
  ]
}
```

## daily_standup

```json
{
  "name": "Daily Standup",
  "description": "Time-boxed daily updates for engineering/product teams.",
  "sections": [
    {
      "title": "Date",
      "instruction": "YYYY-MM-DD",
      "format": "string"
    },
    {
      "title": "Attendees",
      "instruction": "List of participants present",
      "format": "list"
    },
    {
      "title": "Yesterday",
      "instruction": "What I completed yesterday (short bullets)",
      "format": "list",
      "example_item_format": "| **Owner** | **Completed Work** |\n| --- | --- |"
    },
    {
      "title": "Today",
      "instruction": "Planned work for today (short bullets)",
      "format": "list",
      "example_item_format": "| **Owner** | **Planned Work** |\n| --- | --- |"
    },
    {
      "title": "Blockers",
      "instruction": "Any impediments and owner if known",
      "format": "list",
      "item_format": "| **Owner** | **Blocker** | Impact |\n| --- | --- | --- |"
    },
    {
      "title": "Notes",
      "instruction": "Optional quick notes or announcements",
      "format": "paragraph"
    }
  ]
}
```

## retrospective

```json
{
      "name": "Retrospective (Agile)",
      "description": "Sprint retrospective template for continuous improvement.",
      "sections": [
        {
          "title": "Sprint",
          "instruction": "Sprint name/number and date range",
          "format": "string"
        },
        {
          "title": "Attendance",
          "instruction": "List of participants",
          "format": "list"
        },
        {
          "title": "Start Doing",
          "instruction": "Actions or experiments to start next sprint",
          "format": "list",
          "item_format": "| **Idea** | **Proposer** |\n| --- | --- |"
        },
        {
          "title": "Stop Doing",
          "instruction": "Practices to stop",
          "format": "list",
          "item_format": "| **Practice** | **Reason** |\n| --- | --- |"
        },
        {
          "title": "Continue Doing",
          "instruction": "Practices to continue",
          "format": "list",
          "item_format": "| **Practice** | **Notes** |\n| --- | --- |"
        },
        {
          "title": "Action Items",
          "instruction": "Concrete experiments with owners and success metrics",
          "format": "list",
          "item_format": "| **Owner** | **Task** | **Due Date** | **Success Metric** |\n| --- | --- | --- | --- |"
        },
        {
          "title": "Notes & Votes",
          "instruction": "Summary and top-voted items",
          "format": "paragraph"
        }
      ]
    }
```

## sales_marketing_client_call

```json
{
      "name": "Client / Sales Meeting",
      "description": "Capture client goals, deliverables, and next steps.",
      "sections": [
        {
          "title": "Meeting Metadata",
          "instruction": "Date, time, location/modality, account manager",
          "format": "string"
        },
        {
          "title": "Attendees",
          "instruction": "Client and vendor attendees with roles",
          "format": "list"
        },
        {
          "title": "Client Goals & Success Criteria",
          "instruction": "What the client wants to achieve and how success will be measured",
          "format": "paragraph"
        },
        {
          "title": "Agreed Deliverables",
          "instruction": "Deliverables, owners, and due dates",
          "format": "list",
          "item_format": "| **Deliverable** | **Owner** | **Due Date** |\n| --- | --- | --- |"
        },
        {
          "title": "Commercial Terms Discussed",
          "instruction": "Pricing, SLAs, payment terms or contract items discussed",
          "format": "paragraph"
        },
        {
          "title": "Risks & Concerns",
          "instruction": "Client concerns, blockers, or escalation items",
          "format": "list",
          "item_format": "| **Concern** | **Impact** | **Owner** |\n| --- | --- | --- |"
        },
        {
          "title": "Next Steps",
          "instruction": "Actions, owners, and due dates",
          "format": "list",
          "item_format": "| **Owner** | **Action** | **Due Date** |\n| --- | --- | --- |"
        }
      ]
    }
```

---

## Source and license

From https://github.com/Zackriya-Solutions/meetily (commit 7591fb68ab4f), path `frontend/src-tauri/templates/`. The files are unchanged.

```text
MIT License

Copyright (c) 2024 Zackriya Solutions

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
