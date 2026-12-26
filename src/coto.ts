export type CotoValue = string | number | boolean;

export interface CotoDiagnostic {
  severity: "error" | "warning";
  code: string;
  message: string;
  line: number;
  column: number;
}

export interface CotoCompileResult {
  ok: boolean;
  programId: string;
  output: string;
  returnCode: number;
  diagnostics: CotoDiagnostic[];
  instructions: number;
  variables: Record<string, { type: string; value: CotoValue }>;
}

export interface CotoModulePreview {
  format: "minios-vmcoto-preview/1";
  programId: string;
  checksum: string;
  bytes: number;
  instructions: number;
  capabilities: string[];
}

export const COTO_TARGETS = [
  ["hosted-v0", "local C11 tree-walking interpreter"],
  ["macos-arm64", "constrained float / simmer Mach-O assembly subset"],
  ["x86_64-uefi", "checked ELF64 kernel image; loader and boot unverified"]
] as const;

export const COTO_SAMPLES = {
  hello: {
    name: "HOLA-MINIOS.coto",
    label: "Hello, MiniOS",
    source: `# Struct: MiniOS_Session
- string system = "MiniOS/Coto"
- int ideas = 3
- bool ready = FIRE

---

func int main() {
    display("Hola from " .. MiniOS_Session.system .. "!\\n");
    display("Ideas connected: " .. MiniOS_Session.ideas .. "\\n");
    display("Ready: " .. MiniOS_Session.ready .. "\\n");
    return 0;
}
`
  },
  data: {
    name: "ORDER-TICKET.coto",
    label: "Markdown data card",
    source: `# Struct: Order_Ticket
## Customer_Info
- texto name = "Ada"
- entero table_number = 7
## Order_Details
- entero item_id = 42
- bool ready = FIRE

---

functio entero main() {
    imprimir("Ticket: " .. Order_Ticket.Customer_Info.name .. "\\n");
    imprimir("Table: " .. Order_Ticket.Customer_Info.table_number .. "\\n");
    imprimir("Item: " .. Order_Ticket.Order_Details.item_id .. "\\n");
    imprimir("Ready: " .. Order_Ticket.Order_Details.ready .. "\\n");
    retornar 0;
}
`
  },
  spanglish: {
    name: "SPANGLISH-MINIOS.coto",
    label: "Spanglish-Latin",
    source: `           IDENTIFICACION DIVISION.
           PROGRAM-ID. SPANGLISH-MINIOS.

           DATUM DIVISION.
           PROCEDIMIENTO DIVISION.

           FUNCTIO main() -> VACUO {
               TEXTO status_alerta = "Proceso Completo";
               bool listo = FIRE;
               IMPRIMIR(status_alerta .. "\\n");
               IMPRIMIR("Listo: " .. listo .. "\\n");
               RETORNAR;
           }
`
  }
} as const;

type TokenKind = "number" | "string" | "identifier" | "operator" | "eof";
interface Token { kind: TokenKind; value: string; position: number; }

class ExpressionError extends Error {
  constructor(message: string, readonly position = 0){ super(message); }
}

function tokenizeExpression(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while(i < source.length){
    const ch = source[i];
    if(/\s/.test(ch)){ i++; continue; }
    if(ch === '"' || ch === "'"){
      const quote = ch; const start = i++; let value = "", closed = false;
      while(i < source.length){
        const next = source[i++];
        if(next === quote){ closed = true; break; }
        if(next === "\\"){
          if(i >= source.length) break;
          const escaped = source[i++];
          value += ({ n:"\n", r:"\r", t:"\t", "\\":"\\", '"':'"', "'":"'" } as Record<string,string>)[escaped] ?? escaped;
        }else value += next;
      }
      if(!closed) throw new ExpressionError("unterminated string literal", start);
      tokens.push({ kind:"string", value, position:start });
      continue;
    }
    if(/\d/.test(ch)){
      const start = i;
      while(i < source.length && /[\d.]/.test(source[i])) i++;
      const value = source.slice(start,i);
      if(!/^\d+(?:\.\d+)?$/.test(value)) throw new ExpressionError("invalid numeric literal", start);
      tokens.push({ kind:"number", value, position:start });
      continue;
    }
    if(/[A-Za-z_]/.test(ch)){
      const start = i++;
      while(i < source.length && /[A-Za-z0-9_]/.test(source[i])) i++;
      while(source[i] === "." && source[i+1] !== "." && /[A-Za-z_]/.test(source[i+1] || "")){
        i += 2;
        while(i < source.length && /[A-Za-z0-9_]/.test(source[i])) i++;
      }
      const value=source.slice(start,i);
      tokens.push({
        kind:/^(and|or|not)$/.test(value) ? "operator" : "identifier",
        value,
        position:start
      });
      continue;
    }
    const pair = source.slice(i,i+2);
    if(["..","==","!=","<=",">=","&&","||"].includes(pair)){
      tokens.push({ kind:"operator", value:pair, position:i }); i += 2; continue;
    }
    if("+-*/%()!<>".includes(ch)){
      tokens.push({ kind:"operator", value:ch, position:i }); i++; continue;
    }
    throw new ExpressionError(`unexpected token '${ch}'`, i);
  }
  tokens.push({ kind:"eof", value:"", position:source.length });
  return tokens;
}

function valueText(value: CotoValue): string {
  return typeof value === "boolean" ? (value ? "FIRE" : "HOLD") : String(value);
}

function evaluateExpression(source: string, variables: Map<string,{ type:string; value:CotoValue }>): CotoValue {
  const tokens = tokenizeExpression(source);
  let at = 0;
  const peek = () => tokens[at];
  const take = (value?: string) => {
    const token = tokens[at];
    if(value != null && token.value !== value) throw new ExpressionError(`expected '${value}'`, token.position);
    at++; return token;
  };
  const numeric = (value:CotoValue, token:Token) => {
    if(typeof value !== "number" || !Number.isSafeInteger(value)) throw new ExpressionError("numeric expression requires a checked int value", token.position);
    return value;
  };
  const checked = (value:number, token:Token) => {
    if(!Number.isSafeInteger(value)) throw new ExpressionError("integer overflow in checked Coto expression",token.position);
    return value;
  };
  const truthy = (value:CotoValue, token:Token) => {
    if(typeof value !== "boolean") throw new ExpressionError("boolean expression requires FIRE or HOLD", token.position);
    return value;
  };

  const primary = (): CotoValue => {
    const token = peek();
    if(token.kind === "number"){
      take(); const value=Number(token.value);
      if(!Number.isSafeInteger(value)) throw new ExpressionError("decimal literals are not executable in the hosted int preview",token.position);
      return value;
    }
    if(token.kind === "string"){ take(); return token.value; }
    if(token.kind === "identifier"){
      take();
      const name = token.value;
      if(/^FIRE$/i.test(name) || /^true$/i.test(name)) return true;
      if(/^HOLD$/i.test(name) || /^false$/i.test(name)) return false;
      const variable = variables.get(name);
      if(!variable) throw new ExpressionError(`unknown identifier '${name}'`, token.position);
      return variable.value;
    }
    if(token.value === "("){
      take("("); const value = logicalOr(); take(")"); return value;
    }
    throw new ExpressionError("expected a value", token.position);
  };
  const unary = (): CotoValue => {
    const token = peek();
    if(token.value === "-"){ take(); return -numeric(unary(),token); }
    if(token.value === "!" || token.value === "not"){ take(); return !truthy(unary(),token); }
    return primary();
  };
  const multiply = (): CotoValue => {
    let left = unary();
    while(["*","/","%"].includes(peek().value)){
      const operator = take(); const right = numeric(unary(),operator); const first = numeric(left,operator);
      if((operator.value === "/" || operator.value === "%") && right === 0) throw new ExpressionError("division by zero",operator.position);
      left = checked(operator.value === "*" ? first * right : operator.value === "/" ? Math.trunc(first / right) : first % right,operator);
    }
    return left;
  };
  const add = (): CotoValue => {
    let left = multiply();
    while(["+","-"].includes(peek().value)){
      const operator = take(); const right = numeric(multiply(),operator); const first = numeric(left,operator);
      left = checked(operator.value === "+" ? first + right : first - right,operator);
    }
    return left;
  };
  const concat = (): CotoValue => {
    let left = add();
    while(peek().value === ".."){ take(); left = valueText(left) + valueText(add()); }
    return left;
  };
  const compare = (): CotoValue => {
    let left = concat();
    while(["<","<=",">",">="].includes(peek().value)){
      const operator = take(); const right = numeric(concat(),operator); const first = numeric(left,operator);
      left = operator.value === "<" ? first < right : operator.value === "<=" ? first <= right : operator.value === ">" ? first > right : first >= right;
    }
    return left;
  };
  const equality = (): CotoValue => {
    let left = compare();
    while(["==","!="].includes(peek().value)){
      const operator = take(); const right = compare(); left = operator.value === "==" ? left === right : left !== right;
    }
    return left;
  };
  const and = (): CotoValue => {
    let left = equality();
    while(peek().value === "&&" || peek().value === "and"){
      const operator=take(); const right=equality();
      left = truthy(left,operator) && truthy(right,operator);
    }
    return left;
  };
  const or = (): CotoValue => {
    let left = and();
    while(peek().value === "||" || peek().value === "or"){
      const operator=take(); const right=and();
      left = truthy(left,operator) || truthy(right,operator);
    }
    return left;
  };
  const logicalOr = (): CotoValue => or();

  const result = logicalOr();
  if(peek().kind !== "eof") throw new ExpressionError(`unexpected token '${peek().value}'`,peek().position);
  return result;
}

function stripComments(source: string): string {
  let out = "", mode: "code"|"string"|"line"|"block" = "code", quote = "";
  for(let i=0;i<source.length;i++){
    const ch=source[i], next=source[i+1];
    if(mode === "line"){
      if(ch === "\n"){ mode="code"; out += ch; } else out += " ";
    }else if(mode === "block"){
      if(ch === "*" && next === "/"){ out += "  "; i++; mode="code"; }
      else out += ch === "\n" ? "\n" : " ";
    }else if(mode === "string"){
      out += ch;
      if(ch === "\\" && next != null){ out += next; i++; }
      else if(ch === quote) mode="code";
    }else if(ch === "/" && next === "/"){
      out += "  "; i++; mode="line";
    }else if(ch === "/" && next === "*"){
      out += "  "; i++; mode="block";
    }else if(ch === "-" && next === "-" && source[i+2] !== "-" &&
             (i === 0 || /[\s;]/.test(source[i-1]))){
      out += "  "; i++; mode="line";
    }else{
      out += ch;
      if(ch === '"' || ch === "'"){ mode="string"; quote=ch; }
    }
  }
  return out;
}

function lineColumn(source:string,index:number){
  const before=source.slice(0,Math.max(0,index));
  const lines=before.split("\n");
  return { line:lines.length, column:(lines[lines.length-1]?.length || 0)+1 };
}

function findClosingBrace(source:string,open:number):number {
  let depth=0, quote="";
  for(let i=open;i<source.length;i++){
    const ch=source[i];
    if(quote){ if(ch === "\\") i++; else if(ch === quote) quote=""; continue; }
    if(ch === '"' || ch === "'"){ quote=ch; continue; }
    if(ch === "{") depth++;
    else if(ch === "}" && --depth === 0) return i;
  }
  return -1;
}

function splitStatements(body:string,offset:number){
  const statements:Array<{ text:string; index:number }> = [];
  let start=0, quote="", parens=0;
  for(let i=0;i<body.length;i++){
    const ch=body[i];
    if(quote){ if(ch === "\\") i++; else if(ch === quote) quote=""; continue; }
    if(ch === '"' || ch === "'"){ quote=ch; continue; }
    if(ch === "(") parens++;
    else if(ch === ")") parens--;
    else if(ch === ";" && parens === 0){
      const raw=body.slice(start,i); const leading=raw.search(/\S/);
      if(leading >= 0) statements.push({ text:raw.trim(), index:offset+start+leading });
      start=i+1;
    }
  }
  const rest=body.slice(start); const leading=rest.search(/\S/);
  return { statements, trailing:leading >= 0 ? { text:rest.trim(), index:offset+start+leading } : null };
}

type DiagnosticWriter = (
  severity:CotoDiagnostic["severity"],
  code:string,
  message:string,
  index:number
) => void;

function canonicalType(spelling:string):string {
  if(/^(entero|ENTERO)$/.test(spelling)) return "int";
  if(/^(texto|TEXTO)$/.test(spelling)) return "string";
  if(/^(vacuo|VACUO)$/.test(spelling)) return "void";
  return spelling.toLowerCase();
}

function defaultValue(type:string):CotoValue {
  return type === "int" || type === "float" ? 0 : type === "string" ? "" : false;
}

function parseMarkdownData(
  clean:string,
  variables:Map<string,{ type:string; value:CotoValue }>,
  addDiagnostic:DiagnosticWriter
):{ source:string; rootName:string; active:boolean } {
  const first=clean.search(/\S/);
  if(first < 0 || clean[first] !== "#") return {source:clean,rootName:"",active:false};

  const lines=clean.match(/.*(?:\n|$)/g)?.filter(line=>line.length) || [];
  const headings:string[]=[];
  let offset=0, previousLevel=0, handoff=-1, rootName="";

  for(const rawLine of lines){
    const line=rawLine.endsWith("\n") ? rawLine.slice(0,-1) : rawLine;
    const trimmed=line.trim();
    if(trimmed === "---"){
      handoff=offset+rawLine.length;
      break;
    }
    if(!trimmed){ offset += rawLine.length; continue; }

    const heading=/^\s*(#{1,32})\s+(?:(?:Struct|STRUCT):\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(line);
    if(heading){
      const level=heading[1].length;
      if(!rootName && level !== 1)
        addDiagnostic("error","COTO1201","the first Markdown data heading must use one '#'",offset);
      if(previousLevel && level > previousLevel+1)
        addDiagnostic("error","COTO1202","Markdown data heading depth may increase by only one level",offset);
      headings[level-1]=heading[2];
      headings.length=level;
      previousLevel=level;
      if(!rootName) rootName=heading[2];
      offset += rawLine.length;
      continue;
    }

    const field=/^\s*-\s+(int|entero|ENTERO|float|string|texto|TEXTO|bool)\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s*=\s*(.+?))?\s*$/.exec(line);
    if(field){
      if(!headings.length){
        addDiagnostic("error","COTO1203","a Markdown data field requires a heading",offset);
        offset += rawLine.length;
        continue;
      }
      const type=canonicalType(field[1]);
      const name=[...headings,field[2]].join(".");
      const expression=field[3];
      if(type === "float"){
        addDiagnostic("error","COTO1204","float data fields require the constrained macOS ARM64 backend; MiniOS cannot execute them",offset);
        offset += rawLine.length;
        continue;
      }
      try{
        const value=expression == null ? defaultValue(type) : evaluateExpression(expression,variables);
        const actual=typeof value === "number" ? "int" : typeof value === "string" ? "string" : "bool";
        if(actual !== type) throw new ExpressionError("type mismatch: " + name + " expects " + type + ", received " + actual);
        variables.set(name,{type,value});
      }catch(error){
        const issue=error instanceof ExpressionError ? error : new ExpressionError(String(error));
        const expressionAt=expression == null ? 0 : Math.max(0,line.indexOf(expression));
        addDiagnostic("error","COTO1205",issue.message,offset+expressionAt+issue.position);
      }
      offset += rawLine.length;
      continue;
    }

    addDiagnostic("error","COTO1206","expected a Markdown heading, typed '-' field, or '---' execution handoff",offset);
    offset += rawLine.length;
  }

  if(handoff < 0){
    addDiagnostic("error","COTO1207","Markdown data card is missing its '---' execution handoff",Math.max(0,clean.length-1));
    handoff=clean.length;
  }
  const masked=clean.slice(0,handoff).replace(/[^\n]/g," ")+clean.slice(handoff);
  return {source:masked,rootName,active:true};
}

export function compileCoto(source:string):CotoCompileResult {
  let clean=stripComments(source);
  const diagnostics:CotoDiagnostic[]=[];
  const variables=new Map<string,{ type:string; value:CotoValue }>();
  const addDiagnostic=(severity:CotoDiagnostic["severity"],code:string,message:string,index:number) => {
    diagnostics.push({ severity,code,message,...lineColumn(source,index) });
  };
  const markdown=parseMarkdownData(clean,variables,addDiagnostic);
  clean=markdown.source;
  const programId=clean.match(/PROGRAM-ID\.\s+([A-Z0-9-]+)\s*\./i)?.[1] ||
    (markdown.rootName ? markdown.rootName.replace(/_/g,"-").toUpperCase() : "UNTITLED-COTO");
  if(!markdown.active && !/(?:IDENTIFICATION|IDENTIFICACION)\s+DIVISION\./.test(clean))
    addDiagnostic("warning","COTO2001","IDENTIFICATION DIVISION or a Markdown data card is recommended for a visible program contract",0);
  if(!markdown.active && !/(?:PROCEDURE|PROCEDIMIENTO)\s+DIVISION\./.test(clean))
    addDiagnostic("warning","COTO2002","PROCEDURE DIVISION is recommended for executable source",0);

  const typeWord="(?:int|entero|ENTERO|float|string|texto|TEXTO|bool|void|vacuo|VACUO)";
  const mainPattern=new RegExp(
    "(?:func|functio|FUNCTIO)\\s+(?:(?<prefix>"+typeWord+")\\s+main\\s*\\(\\s*\\)|"+
    "main\\s*\\(\\s*\\)\\s*->\\s*(?<postfix>"+typeWord+"))\\s*\\{"
  );
  const main=mainPattern.exec(clean);
  if(!main){
    addDiagnostic("error","COTO1001","expected 'func int main() {' or 'FUNCTIO main() -> VACUO {' entry point",0);
    return { ok:false,programId,output:"",returnCode:1,diagnostics,instructions:0,variables:{} };
  }
  const mainType=canonicalType(main.groups?.prefix || main.groups?.postfix || "int");
  if(!["int","void"].includes(mainType))
    addDiagnostic("error","COTO1004","the MiniOS hosted entry point must return int/entero or void/vacuo",main.index);
  const open=clean.indexOf("{",main.index), close=findClosingBrace(clean,open);
  if(close < 0){
    addDiagnostic("error","COTO1002","main function is missing a closing '}'",open);
    return { ok:false,programId,output:"",returnCode:1,diagnostics,instructions:0,variables:{} };
  }
  const {statements,trailing}=splitStatements(clean.slice(open+1,close),open+1);
  if(trailing) addDiagnostic("error","COTO1003",`missing semicolon after '${trailing.text.slice(0,28)}${trailing.text.length>28?"…":""}'`,trailing.index);

  let output="", returnCode=0, returned=false, instructions=0;
  const qualifiedName="[A-Za-z_][A-Za-z0-9_]*(?:\\.[A-Za-z_][A-Za-z0-9_]*)*";
  const declarationPattern=new RegExp(
    "^(int|entero|ENTERO|float|string|texto|TEXTO|bool)\\s+([A-Za-z_][A-Za-z0-9_]*)(?:\\s*=\\s*([\\s\\S]+))?$"
  );
  const assignmentPattern=new RegExp("^("+qualifiedName+")\\s*=\\s*([\\s\\S]+)$");
  const incrementPattern=new RegExp("^("+qualifiedName+")(\\+\\+|--)$");
  for(const statement of statements){
    if(returned){ addDiagnostic("warning","COTO2004","unreachable statement after return",statement.index); continue; }
    try{
      let match:RegExpExecArray|null;
      if((match=/^(?:display|print|printf|DISPLAY|imprimir|IMPRIMIR)\s*\(([\s\S]*)\)$/.exec(statement.text))){
        output += valueText(evaluateExpression(match[1],variables)); instructions++;
      }else if((match=/^makefirst\s*\(([\s\S]*)\)$/i.exec(statement.text))){
        throw new ExpressionError("makefirst is reserved roadmap syntax; the reference v0 lexer and parser do not implement it");
      }else if((match=/^(?:return|retornar|RETORNAR)(?:\s+([\s\S]+))?$/.exec(statement.text))){
        if(mainType === "void"){
          if(match[1] != null) throw new ExpressionError("a void/vacuo main cannot return a value");
        }else{
          if(match[1] == null) throw new ExpressionError("an int/entero main must return a checked integer value");
          const value=evaluateExpression(match[1],variables);
          if(typeof value !== "number" || !Number.isSafeInteger(value)) throw new ExpressionError("main must return a checked int value");
          returnCode=value;
        }
        returned=true; instructions++;
      }else if((match=declarationPattern.exec(statement.text))){
        const type=canonicalType(match[1]), name=match[2];
        if(type === "float") throw new ExpressionError("float execution requires the constrained macOS ARM64 backend");
        if(variables.has(name)) throw new ExpressionError("duplicate variable '" + name + "'");
        const value=match[3] != null ? evaluateExpression(match[3],variables) : defaultValue(type);
        const actual=typeof value === "number" ? "int" : typeof value === "string" ? "string" : "bool";
        if(actual !== type || (type === "int" && !Number.isSafeInteger(value)))
          throw new ExpressionError("type mismatch: " + name + " expects " + type + ", received " + actual);
        variables.set(name,{type,value}); instructions++;
      }else if((match=assignmentPattern.exec(statement.text))){
        const variable=variables.get(match[1]);
        if(!variable) throw new ExpressionError("unknown identifier '" + match[1] + "'");
        const value=evaluateExpression(match[2],variables);
        const actual=typeof value === "number" ? "int" : typeof value === "string" ? "string" : "bool";
        if(actual !== variable.type)
          throw new ExpressionError("type mismatch: " + match[1] + " expects " + variable.type + ", received " + actual);
        variable.value=value; instructions++;
      }else if((match=incrementPattern.exec(statement.text))){
        const variable=variables.get(match[1]);
        if(!variable) throw new ExpressionError("unknown identifier '" + match[1] + "'");
        if(variable.type !== "int" || typeof variable.value !== "number")
          throw new ExpressionError("increment and decrement require a checked int value");
        const next=variable.value+(match[2] === "++" ? 1 : -1);
        if(!Number.isSafeInteger(next)) throw new ExpressionError("integer overflow in checked Coto expression");
        variable.value=next; instructions++;
      }else{
        throw new ExpressionError("statement is outside the MiniOS hosted preview subset");
      }
    }catch(error){
      const expressionError=error instanceof ExpressionError ? error : new ExpressionError(String(error));
      addDiagnostic("error","COTO1100",expressionError.message,statement.index+expressionError.position);
    }
  }
  if(mainType === "int" && !returned && !diagnostics.some(item=>item.severity === "error"))
    addDiagnostic("warning","COTO2003","integer main has no explicit return; preview uses RETURN-CODE 0",close);
  const variableRecord=Object.fromEntries(variables.entries());
  return { ok:!diagnostics.some(item=>item.severity === "error"),programId,output,returnCode,diagnostics,instructions,variables:variableRecord };
}

function checksum(source:string):string {
  let hash=0x811c9dc5;
  for(let i=0;i<source.length;i++){ hash ^= source.charCodeAt(i); hash=Math.imul(hash,0x01000193)>>>0; }
  return hash.toString(16).padStart(8,"0");
}

export function buildCotoModule(source:string,result: CotoCompileResult):CotoModulePreview|null {
  if(!result.ok) return null;
  return {
    format:"minios-vmcoto-preview/1",
    programId:result.programId,
    checksum:checksum(source),
    bytes:new TextEncoder().encode(source).length + result.instructions*8 + 24,
    instructions:result.instructions,
    capabilities:["console.display"]
  };
}
