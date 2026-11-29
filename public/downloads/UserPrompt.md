Create a LinkedIn post for today's Tableau Viz of the Day using the information available through your four HTTP Request tools.

VIZ OF THE DAY DETAILS:

- Author: {{ $('Main fields').first().json.author_name }}
- Author Profile: {{ $('Main fields').first().json.author_profile }}
- Workbook Repository URL: {{ $('Main fields').first().json.workbook_repo_url }}
- Curated Date: {{ $('Main fields').first().json.curated_at }}
- Engagement: {{ $('Main fields').first().json.view_count ?? 0 }} views, {{ $('Main fields').first().json.favorites_count ?? 0 }} favorites
- Thumbnail image: {{ $('Main fields').item.json.thumbnail_url }}
- Viz url {{ $('Main fields').item.json.viz_url }}
- descriptive curated at: {{ $json.descriptive_curated_at }}

INSTRUCTIONS:

1. Retrieve and examine the workbook information.
2. Identify the most relevant worksheet and retrieve its underlying CSV data.
3. Analyze the data and identify 2–3 meaningful takeaways.
4. Identify the main visualization technique and explain how it helps communicate the findings.
5. Use the author profile for relevant context if appropriate.
6. Write the final LinkedIn post following the structure and guidelines in your system instructions.

Start the post with:
{{ $json.descriptive_curated_at }} - Tableau Viz of the Day by {{ $json.author_name }} 🎉

Workbook URL:
https://public.tableau.com/workbooks/{{ $('Main fields').first().json.workbook_repo_url }}

Return only the final LinkedIn post, ready to publish.
