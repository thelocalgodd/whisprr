-- Adds alternative text to the figures and lets wide tables scroll.
local alt = {
  architecture = "Diagram. The user and counsellor app and the administrator app connect to the API server over HTTP. The server connects to MongoDB, and optionally to the Groq API for chatbot text with no detected crisis.",
  missed = "Bar chart of missed crisis sentences, of 15 in each category, original then improved detector. Direct Ghanaian English 10, 6. Direct Pidgin 11, 5. Misspelled 15, 9. With negation 14, 14. Indirect Ghanaian English 15, 15. Indirect Pidgin 15, 15.",
}

function Image(image)
  for name, text in pairs(alt) do
    if image.src:find(name, 1, true) then image.caption = { pandoc.Str(text) } end
  end
  image.attributes.width = nil
  return image
end

-- LaTeX \paragraph titles become plain subheadings without a number.
function Header(header)
  if header.level >= 4 then
    header.level = 2 -- build.sh moves every level down by one
    header.classes:insert("unnumbered")
  end
  return header
end

function Table(tbl)
  return pandoc.Div(tbl, { class = "scroll", tabindex = "0" })
end
