// The legacy simulator's built-in examples.
export const EXAMPLES: { az: string; en: string; code: string }[] = [
  { az: 'Kitabdakı nümunə (students)', en: 'The book example (students)', code: "var students = [\n  { id: 14, name: 'Kyle' },\n  { id: 73, name: 'Suzy' },\n  { id: 112, name: 'Frank' },\n  { id: 6, name: 'Sarah' }\n];\n\nfunction getStudentName(studentID) {\n  for (let student of students) {\n    if (student.id == studentID) {\n      return student.name;\n    }\n  }\n}\n\nvar nextStudent = getStudentName(73);\nconsole.log(nextStudent);\n" },
  { az: 'Hoisting və TDZ', en: 'Hoisting and TDZ', code: "console.log(a);\nsayHi();\nvar a = 5;\nconsole.log(a);\n\nfunction sayHi() {\n  console.log('Hi!');\n}\n\nconsole.log(b);\nlet b = 10;\n" },
  { az: 'Closure: sayğac', en: 'Closure: counter', code: "function createCounter() {\n  let count = 0;\n  return function increment() {\n    count++;\n    return count;\n  };\n}\n\nconst counter = createCounter();\nconsole.log(counter());\nconsole.log(counter());\n" },
  { az: 'var və let: bloklar', en: 'var vs let: blocks', code: "var x = 100;\n\n{\n  var x = 500;\n}\n\nlet a = x;\n\n{\n  let a = 10000;\n}\n\nconsole.log(a);\n" },
  { az: 'Lexical scope: 10 yoxsa 50?', en: 'Lexical scope: 10 or 50?', code: "const discount = 10;\n\nfunction getDiscount() {\n  return discount;\n}\n\nfunction checkout() {\n  const discount = 50;\n  return getDiscount();\n}\n\nconsole.log(checkout());\n" },
  { az: 'Döngü + setTimeout (var)', en: 'Loop + setTimeout (var)', code: "for (var i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 100);\n}\n" },
  { az: 'Döngü + setTimeout (let)', en: 'Loop + setTimeout (let)', code: "for (let i = 0; i < 3; i++) {\n  setTimeout(() => console.log(i), 100);\n}\n" },
  { az: 'Təsadüfi global (strict mode-u yandır)', en: 'Accidental global (try strict mode)', code: "function calculateTotal(price, qty) {\n  totl = price * qty;\n  return totl;\n}\n\nconsole.log(calculateTotal(10, 3));\nconsole.log(totl);\n" },
  { az: 'Undeclared və typeof', en: 'Undeclared and typeof', code: "let price;\nconsole.log(price);\nconsole.log(typeof qty);\nconsole.log(qty);\n" },
  { az: 'Syntax xətası (Howdy)', en: 'Syntax error (Howdy)', code: "console.log('Howdy');\n\nsaySomething('Hello', 'Hi');\n\nfunction saySomething(greeting, greeting) {\n  'use strict';\n  console.log(greeting);\n}\n" },
];
