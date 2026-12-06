export function transformText(text, action, indent = "2") {
  if (action === "json") {
    try { JSON.parse(text); }
    catch (error) { throw new Error(`Invalid JSON: ${error.message}`); }
    // Validate with JSON.parse, but format the original tokens: stringify would
    // round large number literals and discard duplicate object keys.
    const tokens = text.match(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:]+/g) || [];
    const unit = indent === "tab" ? "\t" : " ".repeat(Number(indent));
    let depth = 0, output = "";
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i], previous = tokens[i - 1];
      if (token === "{" || token === "[") {
        output += token; depth++;
        if (tokens[i + 1] !== (token === "{" ? "}" : "]")) output += "\n" + unit.repeat(depth);
      } else if (token === "}" || token === "]") {
        depth--;
        if (previous !== (token === "}" ? "{" : "[")) output += "\n" + unit.repeat(depth);
        output += token;
      } else if (token === ",") output += ",\n" + unit.repeat(depth);
      else if (token === ":") output += ": ";
      else output += token;
    }
    return output + (text.endsWith("\n") ? "\n" : "");
  }
  if (action === "upper") return text.toLocaleUpperCase();
  if (action === "lower") return text.toLocaleLowerCase();
  const finalNewline = text.endsWith("\n");
  let lines = (finalNewline ? text.slice(0, -1) : text).split("\n");
  if (action === "sort") lines.sort();
  else if (action === "deduplicate") lines = [...new Set(lines)];
  else if (action === "trim") lines = lines.map(line => line.replace(/[\t ]+$/g, ""));
  else throw new Error("Choose a text tool.");
  return lines.join("\n") + (finalNewline ? "\n" : "");
}
