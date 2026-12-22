import type { ChapterMeta, SubjectCourse } from './course-catalog';

export const COMPUTER_CHAPTER_DETAILS: Record<string, ChapterMeta> = {
  'Computer Fundamentals & Logic': {
    chapterNumber: 1,
    title: 'Computer Fundamentals & Logic',
    description:
      'Start from zero: understand hardware, software, binary numbers, memory, algorithms, flowcharts, and how computers execute code.',
    topics: [
      'Basic: What Is a Computer? Hardware vs Software',
      'Basic: CPU, RAM, Storage, and Input/Output Devices',
      'Basic: Number Systems (Binary, Octal, Decimal, Hexadecimal)',
      'Basic: Operating Systems, Files, Folders, and Shortcuts',
      'Intermediate: Logic Gates (AND, OR, NOT, XOR) and Truth Tables',
      'Intermediate: Algorithms, Pseudocode, and Flowcharts',
      'Intermediate: Compilers, Interpreters, and Virtual Machines',
      'Advanced: Memory Layout (Stack vs Heap) and Pointers Intro',
      'Advanced: Character Encoding (ASCII, UTF-8, Unicode)',
      'Advanced: How a Program Runs from Source Code to CPU',
    ],
    notesSummary:
      'Every programming language ultimately translates human-readable instructions into binary machine code that the CPU executes using memory and registers.',
    formulaSheet: [
      '1 Byte = 8 Bits | 1 KB = 1024 B | 1 MB = 1024 KB | 1 GB = 1024 MB',
      'Binary to Decimal: sum(bit_i * 2^i)',
      'Program Flow: Source Code -> Compiler/Interpreter -> Machine Code -> CPU',
      'Stack: LIFO fast local variables | Heap: Dynamic allocated objects',
    ],
  },

  'HTML & CSS (Basic to Advanced)': {
    chapterNumber: 2,
    title: 'HTML & CSS (Basic to Advanced)',
    description:
      'Build modern, accessible, responsive websites from your first HTML tag to CSS Grid, Flexbox, animations, and design systems.',
    topics: [
      'Basic: How the Web Works (HTML, CSS, Browser, HTTP)',
      'Basic: HTML Document Structure, Headings, Text, and Links',
      'Basic: Images, Audio, Video, Lists, and Tables',
      'Basic: Forms, Inputs, Labels, and Basic Validation',
      'Basic: CSS Selectors, Colors, Fonts, and Units (px, rem, %)',
      'Intermediate: The CSS Box Model (Margin, Border, Padding, Content)',
      'Intermediate: Semantic HTML5 and Web Accessibility (ARIA)',
      'Intermediate: Flexbox Layout from Zero to Mastery',
      'Intermediate: CSS Grid for Two-Dimensional Page Layouts',
      'Intermediate: Responsive Design and Media Queries',
      'Advanced: CSS Variables, Transitions, and Keyframe Animations',
      'Advanced: Modern CSS (clamp, container queries, layers, BEM)',
    ],
    notesSummary:
      'HTML defines semantic structure and meaning, while CSS controls layout, typography, responsiveness, and visual polish across every screen size.',
    formulaSheet: [
      '<!DOCTYPE html> -> <html> -> <head> + <body>',
      'Box Model Total Width = content + padding + border + margin',
      'Flexbox: display: flex; justify-content: center; align-items: center;',
      'Grid: display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));',
    ],
  },

  'JavaScript (Basic to Advanced)': {
    chapterNumber: 3,
    title: 'JavaScript (Basic to Advanced)',
    description:
      'Master the language of the web from variables and DOM manipulation to async/await, closures, prototypes, and performance.',
    topics: [
      'Basic: Variables (let, const, var) and Data Types',
      'Basic: Operators, Conditionals (if/else, switch), and Loops',
      'Basic: Functions, Parameters, Return Values, and Arrow Functions',
      'Basic: Arrays, Objects, and Built-in Methods',
      'Intermediate: DOM Selection, Events, and Interactive Web Pages',
      'Intermediate: Scope, Hoisting, and Closures Explained',
      'Intermediate: Array Pipelines (map, filter, reduce, find)',
      'Intermediate: Destructuring, Spread, Rest, and ES Modules',
      'Intermediate: Callbacks, Promises, and async/await',
      'Advanced: Event Loop, Microtasks, Macrotasks, and Call Stack',
      'Advanced: Prototypes, this Binding, Classes, and Inheritance',
      'Advanced: Error Handling, Fetch API, Storage, and Performance',
    ],
    notesSummary:
      'JavaScript powers interactive web apps, servers (Node.js), and mobile apps. Mastering closures, async flow, and the event loop unlocks senior-level engineering.',
    formulaSheet: [
      'const add = (a, b) => a + b;',
      'arr.map(fn) | arr.filter(pred) | arr.reduce((acc, cur) => ..., init)',
      'async function load() { const res = await fetch(url); return res.json(); }',
      'Event Loop Order: Call Stack -> Microtasks (Promise) -> Macrotasks (setTimeout)',
    ],
  },

  'TypeScript (Basic to Advanced)': {
    chapterNumber: 4,
    title: 'TypeScript (Basic to Advanced)',
    description:
      'Write safer, scalable JavaScript using static types, interfaces, generics, discriminated unions, and type-level programming.',
    topics: [
      'Basic: Why TypeScript? Setup and First Typed Script',
      'Basic: Primitive Types, Type Inference, and Annotations',
      'Basic: Typing Functions, Objects, Arrays, and Tuples',
      'Basic: Unions, Literals, Enums, and Optional Properties',
      'Intermediate: Interfaces vs Type Aliases',
      'Intermediate: Type Narrowing and Custom Type Guards',
      'Intermediate: Generics for Reusable Functions and Classes',
      'Intermediate: Utility Types (Partial, Pick, Omit, Record)',
      'Advanced: Discriminated Unions and Exhaustive Checking',
      'Advanced: Conditional Types, Mapped Types, and infer Keyword',
      'Advanced: Strict tsconfig, Declaration Files, and Type Safety',
    ],
    notesSummary:
      'TypeScript adds compile-time static typing on top of JavaScript, catching bugs early while improving editor autocomplete and large-team refactoring.',
    formulaSheet: [
      'interface User { id: string; name: string; role?: "student" | "teacher"; }',
      'function identity<T>(value: T): T { return value; }',
      'type UpdateUser = Partial<Omit<User, "id">>;',
      'type Result<T> = { ok: true; data: T } | { ok: false; error: string };',
    ],
  },

  'Python (Basic to Advanced)': {
    chapterNumber: 5,
    title: 'Python (Basic to Advanced)',
    description:
      'Go from your first print statement to OOP, decorators, generators, concurrency, testing, and automation in Python.',
    topics: [
      'Basic: Installing Python, print(), Input, and Comments',
      'Basic: Variables, Data Types, Type Casting, and Operators',
      'Basic: Strings, Indexing, Slicing, and f-Strings',
      'Basic: Conditionals (if/elif/else) and Loops (for, while)',
      'Basic: Lists, Tuples, Sets, and Dictionaries',
      'Intermediate: Functions, Default Args, *args, and **kwargs',
      'Intermediate: List, Dict, and Set Comprehensions',
      'Intermediate: File Handling (TXT, CSV, JSON) and Context Managers',
      'Intermediate: Exceptions, Modules, Packages, and venv',
      'Intermediate: Object-Oriented Programming (Classes, Inheritance)',
      'Advanced: Iterators, Generators (yield), and Decorators',
      'Advanced: Type Hints, Dataclasses, Asyncio, and Unit Testing',
    ],
    notesSummary:
      'Python combines readable syntax with a massive ecosystem spanning web development, automation, scripting, data science, and artificial intelligence.',
    formulaSheet: [
      'squares = [x * x for x in range(10) if x % 2 == 0]',
      'with open("data.json") as f: data = json.load(f)',
      'def timer(fn): def wrap(*a, **k): return fn(*a, **k); return wrap',
      'async def fetch(): await asyncio.sleep(1)',
    ],
  },

  'C Programming (Basic to Advanced)': {
    chapterNumber: 6,
    title: 'C Programming (Basic to Advanced)',
    description:
      'Understand low-level programming, memory addresses, pointers, structs, dynamic allocation, and building systems software in C.',
    topics: [
      'Basic: Structure of a C Program, GCC, and printf/scanf',
      'Basic: Data Types, Constants, Operators, and Format Specifiers',
      'Basic: Control Flow (if/else, switch, for, while, do-while)',
      'Basic: Functions, Scope, Recursion, and Header Files',
      'Basic: Arrays and C Strings (Null-Terminated char Arrays)',
      'Intermediate: Pointers, Addresses (&), and Dereferencing (*)',
      'Intermediate: Pointer Arithmetic and Arrays vs Pointers',
      'Intermediate: Structures (struct), Unions, and typedef',
      'Intermediate: Dynamic Memory (malloc, calloc, realloc, free)',
      'Advanced: Function Pointers, Callbacks, and Generic void*',
      'Advanced: File I/O, Bitwise Operations, and Macros',
      'Advanced: Memory Safety, Undefined Behavior, and Debugging',
    ],
    notesSummary:
      'C gives direct control over memory and hardware performance, forming the foundation of operating systems, embedded firmware, databases, and compilers.',
    formulaSheet: [
      'int x = 10; int *p = &x;  // *p reads or modifies x',
      'int *arr = malloc(n * sizeof(int)); ... free(arr);',
      'struct Node { int data; struct Node *next; };',
      'Bit flags: set (x |= mask) | clear (x &= ~mask) | toggle (x ^= mask)',
    ],
  },

  'C++ (Basic to Advanced)': {
    chapterNumber: 7,
    title: 'C++ (Basic to Advanced)',
    description:
      'Master modern C++ from syntax and OOP to the Standard Template Library (STL), smart pointers, templates, and concurrency.',
    topics: [
      'Basic: C++ Setup, cin/cout, Variables, and Namespaces',
      'Basic: Conditionals, Loops, Functions, and References',
      'Basic: Arrays, std::string, and std::vector Basics',
      'Intermediate: Classes, Constructors, Destructors, and Encapsulation',
      'Intermediate: Inheritance, Polymorphism, and Virtual Functions',
      'Intermediate: Operator Overloading and Copy Semantics',
      'Intermediate: STL Containers (vector, map, set, unordered_map)',
      'Intermediate: STL Algorithms, Iterators, and Lambdas',
      'Advanced: RAII and Smart Pointers (unique_ptr, shared_ptr)',
      'Advanced: Move Semantics, Rvalue References, and std::move',
      'Advanced: Templates, Generic Programming, and Concepts',
      'Advanced: Multithreading (std::thread, mutex, async)',
    ],
    notesSummary:
      'Modern C++ blends zero-overhead performance with high-level abstractions like RAII, smart pointers, templates, and the STL for games, browsers, and engines.',
    formulaSheet: [
      'std::vector<int> v = {3, 1, 2}; std::sort(v.begin(), v.end());',
      'auto p = std::make_unique<Widget>();',
      'template <typename T> T maxOf(T a, T b) { return a > b ? a : b; }',
      'RAII: Acquire resources in constructor, release automatically in destructor',
    ],
  },

  'Java (Basic to Advanced)': {
    chapterNumber: 8,
    title: 'Java (Basic to Advanced)',
    description:
      'Learn Java from JVM fundamentals and OOP to Collections, Streams, Generics, Multithreading, and backend architecture.',
    topics: [
      'Basic: JDK, JRE, JVM, and Your First Java Program',
      'Basic: Primitive Types, Variables, Operators, and Scanner',
      'Basic: Conditionals, Loops, Methods, and Arrays',
      'Basic: Strings, StringBuilder, and Immutability',
      'Intermediate: Classes, Objects, Constructors, and static/final',
      'Intermediate: Inheritance, Interfaces, Abstract Classes, Polymorphism',
      'Intermediate: Exception Handling (try/catch/finally/try-with-resources)',
      'Intermediate: Collections Framework (List, Set, Map, Queue)',
      'Intermediate: Generics, Comparators, and Hashing (equals/hashCode)',
      'Advanced: Lambdas, Functional Interfaces, and Stream API',
      'Advanced: Concurrency (Threads, Executors, Locks, CompletableFuture)',
      'Advanced: JVM Memory, Garbage Collection, and Records',
    ],
    notesSummary:
      'Java runs on the JVM with strong typing, mature concurrency tools, and an ecosystem powering enterprise backends, Android apps, and big data systems.',
    formulaSheet: [
      'List<String> out = names.stream().filter(s -> s.length() > 3).toList();',
      'Always override equals() and hashCode() together for HashMap keys',
      'try (var br = new BufferedReader(fr)) { ... }',
      'Record: public record Point(int x, int y) {}',
    ],
  },

  'SQL & Databases (Basic to Advanced)': {
    chapterNumber: 9,
    title: 'SQL & Databases (Basic to Advanced)',
    description:
      'Design relational schemas and master queries from SELECT and JOIN to indexes, transactions, CTEs, and window functions.',
    topics: [
      'Basic: Relational Databases, Tables, Rows, Columns, and Keys',
      'Basic: SELECT, WHERE, ORDER BY, LIMIT, and DISTINCT',
      'Basic: INSERT, UPDATE, DELETE, and Safe Mutations',
      'Basic: Aggregate Functions (COUNT, SUM, AVG, MIN, MAX)',
      'Intermediate: GROUP BY, HAVING, and Filtering Groups',
      'Intermediate: INNER, LEFT, RIGHT, and FULL OUTER JOINs',
      'Intermediate: Primary Keys, Foreign Keys, and Normalization',
      'Intermediate: Subqueries and Common Table Expressions (CTEs)',
      'Advanced: Window Functions (ROW_NUMBER, RANK, LAG, LEAD)',
      'Advanced: Indexes, B-Trees, and EXPLAIN Query Optimization',
      'Advanced: Transactions, ACID Properties, and Isolation Levels',
      'Advanced: SQL vs NoSQL Tradeoffs and Schema Migrations',
    ],
    notesSummary:
      'SQL is the universal language for structured data. Understanding normalization, joins, indexing, and transactions ensures both correctness and speed.',
    formulaSheet: [
      'Order: FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY',
      'SELECT u.name, COUNT(o.id) FROM users u LEFT JOIN orders o ON u.id = o.user_id GROUP BY u.id;',
      'RANK() OVER (PARTITION BY dept ORDER BY salary DESC)',
      'ACID: Atomicity, Consistency, Isolation, Durability',
    ],
  },

  'C# & .NET (Basic to Advanced)': {
    chapterNumber: 10,
    title: 'C# & .NET (Basic to Advanced)',
    description:
      'Build web APIs, desktop software, and Unity games using modern C# syntax, LINQ, async/await, and dependency injection.',
    topics: [
      'Basic: .NET SDK, Program Structure, and Console I/O',
      'Basic: Value vs Reference Types, var, and String Interpolation',
      'Basic: Control Flow, Methods, Arrays, and Lists',
      'Intermediate: Classes, Properties, Records, and Pattern Matching',
      'Intermediate: Interfaces, Inheritance, Generics, and Nullable Types',
      'Intermediate: Delegates, Events, and Lambda Expressions',
      'Intermediate: LINQ Queries (Where, Select, GroupBy, Join)',
      'Advanced: async/await, Task, and CancellationToken',
      'Advanced: Dependency Injection and ASP.NET Core Web APIs',
      'Advanced: Span<T>, Garbage Collection, and Performance Tuning',
    ],
    notesSummary:
      'C# combines expressive modern syntax with high performance across enterprise APIs, cloud services, cross-platform apps, and game development in Unity.',
    formulaSheet: [
      'var top = students.Where(s => s.Score >= 90).Select(s => s.Name).ToList();',
      'public record Student(int Id, string Name, int Score);',
      'public async Task<string> FetchAsync(CancellationToken ct) => ...;',
    ],
  },

  'PHP & Web Backend (Basic to Advanced)': {
    chapterNumber: 11,
    title: 'PHP & Web Backend (Basic to Advanced)',
    description:
      'Learn modern PHP 8+ for server-side web development, forms, PDO databases, sessions, security, and REST APIs.',
    topics: [
      'Basic: How PHP Runs on a Server and First PHP Script',
      'Basic: Variables, Types, Strings, Arrays, and Operators',
      'Basic: Conditionals, Loops, Functions, and Strict Types',
      'Intermediate: Handling GET/POST Forms, Validation, and Sanitization',
      'Intermediate: Sessions, Cookies, and Authentication Flows',
      'Intermediate: Object-Oriented PHP, Namespaces, and Composer',
      'Intermediate: MySQL/Postgres with PDO Prepared Statements',
      'Advanced: Building Secure REST APIs and JSON Responses',
      'Advanced: Security (SQL Injection, XSS, CSRF, Password Hashing)',
      'Advanced: Attributes, Fibers, Caching, and Deployment',
    ],
    notesSummary:
      'Modern PHP 8+ supports typed OOP, Composer packages, prepared statements, and clean REST APIs that power a large share of the web.',
    formulaSheet: [
      '$stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?");',
      '$hash = password_hash($password, PASSWORD_DEFAULT);',
      'htmlspecialchars($userInput, ENT_QUOTES, "UTF-8");',
    ],
  },

  'Go (Golang) (Basic to Advanced)': {
    chapterNumber: 12,
    title: 'Go (Golang) (Basic to Advanced)',
    description:
      'Write fast, simple, concurrent backend services and CLI tools using Go slices, interfaces, goroutines, and channels.',
    topics: [
      'Basic: Go Modules, Packages, and Hello World',
      'Basic: Variables, Constants, Zero Values, and Control Flow',
      'Basic: Functions, Multiple Returns, and defer',
      'Basic: Arrays, Slices, Maps, and Range Loops',
      'Intermediate: Structs, Methods, and Value vs Pointer Receivers',
      'Intermediate: Implicit Interfaces and Composition',
      'Intermediate: Idiomatic Error Handling and Error Wrapping',
      'Intermediate: net/http Servers, Routing, and JSON Encoding',
      'Advanced: Goroutines, Channels, select, and WaitGroups',
      'Advanced: Context Cancellation, Timeouts, and Race Detection',
      'Advanced: Testing, Benchmarking, and Microservice Patterns',
    ],
    notesSummary:
      'Go prioritizes simplicity, fast compilation, and lightweight concurrency with goroutines and channels—ideal for APIs, cloud tooling, and distributed systems.',
    formulaSheet: [
      'if err != nil { return fmt.Errorf("load user: %w", err) }',
      'ch := make(chan int); go func() { ch <- 42 }(); val := <-ch',
      'ctx, cancel := context.WithTimeout(parent, 3*time.Second); defer cancel()',
    ],
  },

  'Rust (Basic to Advanced)': {
    chapterNumber: 13,
    title: 'Rust (Basic to Advanced)',
    description:
      'Achieve C-level performance with memory safety using Rust ownership, borrowing, lifetimes, traits, and fearless concurrency.',
    topics: [
      'Basic: Cargo, rustc, Variables, Mutability, and Shadowing',
      'Basic: Scalar Types, Tuples, Arrays, and Expressions',
      'Basic: Functions, Control Flow, and Loops',
      'Intermediate: Ownership Rules, Move Semantics, and Clone',
      'Intermediate: References, Borrowing Rules, and Slices',
      'Intermediate: Structs, Enums, and Exhaustive match',
      'Intermediate: Error Handling with Option<T> and Result<T, E>',
      'Intermediate: Collections (Vec, String, HashMap) and Iterators',
      'Advanced: Generics, Traits, and Trait Bounds',
      'Advanced: Lifetimes and Zero-Cost Abstractions',
      'Advanced: Smart Pointers (Box, Rc, Arc, RefCell)',
      'Advanced: Fearless Concurrency, Async Rust, and Tokio',
    ],
    notesSummary:
      'Rust guarantees memory and thread safety at compile time without a garbage collector by tracking ownership, borrowing, and lifetimes.',
    formulaSheet: [
      'Rule: Either one mutable reference (&mut T) OR many immutable (&T)',
      'let value = some_result?; // propagates Err early',
      'fn longest<\'a>(x: &\'a str, y: &\'a str) -> &\'a str',
    ],
  },

  'Kotlin (Basic to Advanced)': {
    chapterNumber: 14,
    title: 'Kotlin (Basic to Advanced)',
    description:
      'Build concise, null-safe Android and backend apps with Kotlin data classes, lambdas, extension functions, and coroutines.',
    topics: [
      'Basic: val vs var, Types, String Templates, and Null Safety',
      'Basic: if/when Expressions, Loops, and Functions',
      'Basic: Collections (List, Set, Map) and Mutability',
      'Intermediate: Classes, Data Classes, Objects, and Sealed Classes',
      'Intermediate: Extension Functions and Scope Functions (let, apply)',
      'Intermediate: Higher-Order Functions, Lambdas, and Collection Ops',
      'Intermediate: Generics and Java Interoperability',
      'Advanced: Coroutines, suspend Functions, and Structured Concurrency',
      'Advanced: Flow, StateFlow, and Reactive Streams',
      'Advanced: Android Jetpack Compose Architecture Basics',
    ],
    notesSummary:
      'Kotlin modernizes JVM and Android development with built-in null safety, expressive expressions, and structured concurrency via coroutines.',
    formulaSheet: [
      'val len: Int = name?.length ?: 0',
      'data class User(val id: Int, val name: String)',
      'suspend fun loadUser(id: String): User = withContext(Dispatchers.IO) { ... }',
    ],
  },

  'Swift (Basic to Advanced)': {
    chapterNumber: 15,
    title: 'Swift (Basic to Advanced)',
    description:
      'Create fast, safe iOS, macOS, and Apple ecosystem apps using optionals, value types, protocols, and async/await.',
    topics: [
      'Basic: let vs var, Types, Strings, and Print/Interpolation',
      'Basic: Optionals, if let, guard let, and Nil Coalescing',
      'Basic: Control Flow, Functions, and Argument Labels',
      'Basic: Arrays, Dictionaries, and Sets',
      'Intermediate: Structs vs Classes (Value vs Reference Types)',
      'Intermediate: Enums with Associated Values and switch',
      'Intermediate: Closures, map/filter/reduce, and Error Handling',
      'Intermediate: Protocols, Extensions, and Protocol-Oriented Design',
      'Advanced: ARC Memory Management and Retain Cycles (weak/unowned)',
      'Advanced: Swift Concurrency (async/await, Task, Actors)',
      'Advanced: Declarative UI with SwiftUI State and Views',
    ],
    notesSummary:
      'Swift combines safety, performance, and clarity with value-type structs, protocol-oriented design, and compiler-checked concurrency.',
    formulaSheet: [
      'guard let user = currentUser else { return }',
      'enum LoadState<T> { case loading, loaded(T), failed(Error) }',
      'let data = try await URLSession.shared.data(from: url)',
    ],
  },

  'Dart & Flutter (Basic to Advanced)': {
    chapterNumber: 16,
    title: 'Dart & Flutter (Basic to Advanced)',
    description:
      'Build cross-platform mobile, web, and desktop apps from one codebase using Dart null safety and Flutter widgets.',
    topics: [
      'Basic: Dart Variables, final/const, Types, and Null Safety',
      'Basic: Control Flow, Functions, and Collections',
      'Intermediate: Classes, Constructors, Mixins, and Extensions',
      'Intermediate: Futures, async/await, and Streams',
      'Intermediate: Flutter Widget Tree (Stateless vs StatefulWidget)',
      'Intermediate: Layouts (Row, Column, Stack, ListView, Responsive)',
      'Advanced: Navigation, Forms, Networking, and JSON Parsing',
      'Advanced: State Management Patterns and Performance',
      'Advanced: Animations, Platform Channels, and Release Builds',
    ],
    notesSummary:
      'Dart powers Flutter, enabling smooth 60–120fps cross-platform interfaces with declarative widgets and hot reload.',
    formulaSheet: [
      'final label = title ?? "Untitled";',
      'Future<void> sync() async { await api.fetch(); }',
      'UI = f(state): rebuild widgets reactively when state changes',
    ],
  },

  'Ruby (Basic to Advanced)': {
    chapterNumber: 17,
    title: 'Ruby (Basic to Advanced)',
    description:
      'Write expressive, developer-friendly code with Ruby blocks, enumerables, OOP, metaprogramming, and web basics.',
    topics: [
      'Basic: Ruby Syntax, Variables, Symbols, Strings, and Arrays',
      'Basic: Hashes, Conditionals, Loops, and Truthiness',
      'Basic: Methods, Keyword Arguments, and Return Values',
      'Intermediate: Blocks, Procs, Lambdas, and yield',
      'Intermediate: Enumerable Power (map, select, reject, reduce)',
      'Intermediate: Classes, Modules, Mixins, and attr_accessor',
      'Intermediate: Exceptions, Files, and Gems (Bundler)',
      'Advanced: Metaprogramming (define_method, method_missing)',
      'Advanced: Testing with RSpec and Web Basics with Rails',
    ],
    notesSummary:
      'Ruby treats everything as an object and emphasizes clean, expressive code with powerful blocks and mixins.',
    formulaSheet: [
      'evens = (1..10).select { |n| n.even? }',
      'class User; attr_accessor :name; end',
      'def with_log; puts "start"; yield; puts "done"; end',
    ],
  },

  'Bash & Shell Scripting (Basic to Advanced)': {
    chapterNumber: 18,
    title: 'Bash & Shell Scripting (Basic to Advanced)',
    description:
      'Automate Linux, macOS, and CI workflows using terminal commands, pipes, redirection, scripting, and process management.',
    topics: [
      'Basic: Navigation (pwd, ls, cd), Files, and Permissions (chmod)',
      'Basic: Reading & Searching Text (cat, less, grep, find)',
      'Basic: Pipes (|), Redirection (>, >>, 2>&1), and Environment Vars',
      'Intermediate: Writing Scripts, Shebang (#!/usr/bin/env bash), Args',
      'Intermediate: Variables, Conditionals, Loops, and Functions',
      'Intermediate: Exit Codes, set -euo pipefail, and Quoting Safety',
      'Advanced: awk, sed, Regular Expressions, and Log Processing',
      'Advanced: Cron Jobs, SSH, Systemd Services, and Automation',
    ],
    notesSummary:
      'Shell scripting turns repetitive command-line tasks into reliable, composable automation across servers and developer machines.',
    formulaSheet: [
      '#!/usr/bin/env bash\nset -euo pipefail',
      'grep -rn "TODO" src/ | wc -l',
      'find . -name "*.log" -mtime +7 -delete',
    ],
  },

  'R & Data Science (Basic to Advanced)': {
    chapterNumber: 19,
    title: 'R & Data Science (Basic to Advanced)',
    description:
      'Analyze datasets, compute statistics, and create publication-ready visualizations using R, tidyverse, and modeling.',
    topics: [
      'Basic: RStudio, Vectors, Lists, Matrices, and Factors',
      'Basic: Data Frames, Indexing, and Importing CSV/Excel Data',
      'Basic: Functions, Conditionals, and Apply Family',
      'Intermediate: Data Wrangling with dplyr (filter, select, mutate)',
      'Intermediate: Visualization with ggplot2 (Layers, Aesthetics, Facets)',
      'Intermediate: Exploratory Data Analysis and Missing Values',
      'Advanced: Statistical Testing (t-test, ANOVA, Chi-Square)',
      'Advanced: Linear/Logistic Regression and Reproducible Reports',
    ],
    notesSummary:
      'R excels at statistical computing, hypothesis testing, and clean grammar-of-graphics visualizations for research and analytics.',
    formulaSheet: [
      'df |> filter(score >= 80) |> group_by(class) |> summarize(avg = mean(score))',
      'ggplot(df, aes(x, y, color = group)) + geom_point()',
      'model <- lm(y ~ x1 + x2, data = df); summary(model)',
    ],
  },

  'Data Structures & Algorithms (DSA)': {
    chapterNumber: 20,
    title: 'Data Structures & Algorithms (DSA)',
    description:
      'Build problem-solving mastery across all languages: complexity analysis, trees, graphs, dynamic programming, and interviews.',
    topics: [
      'Basic: Big-O Time and Space Complexity Analysis',
      'Basic: Arrays, Strings, Two Pointers, and Sliding Window',
      'Basic: Hash Maps, Sets, and Frequency Counting',
      'Basic: Recursion and Mathematical Thinking',
      'Intermediate: Linked Lists (Fast & Slow Pointers, Reversal)',
      'Intermediate: Stacks, Queues, Monotonic Stack, and Deques',
      'Intermediate: Binary Search and Sorting Algorithms',
      'Intermediate: Binary Trees, BSTs, BFS, and DFS Traversals',
      'Advanced: Heaps, Priority Queues, and Tries',
      'Advanced: Graphs (Dijkstra, Topo Sort, Union-Find)',
      'Advanced: Backtracking, Greedy, and Dynamic Programming',
      'Advanced: Bit Manipulation and Interview Problem Strategy',
    ],
    notesSummary:
      'Data structures and algorithms are language-independent tools for turning slow brute-force solutions into scalable, optimal software.',
    formulaSheet: [
      'O(1) < O(log n) < O(n) < O(n log n) < O(n^2) < O(2^n)',
      'Binary Search: mid = low + (high - low) / 2',
      'DFS uses Stack/Recursion | BFS uses Queue (shortest unweighted path)',
      'DP = Optimal Substructure + Overlapping Subproblems',
    ],
  },

  'OS, Networks & Cybersecurity': {
    chapterNumber: 21,
    title: 'OS, Networks & Cybersecurity',
    description:
      'Understand processes, virtual memory, TCP/IP, HTTP/HTTPS, DNS, encryption, and how to defend modern applications.',
    topics: [
      'Basic: Operating System Core (Kernel, User Space, Syscalls)',
      'Basic: Processes, Threads, Scheduling, and Deadlocks',
      'Basic: How the Internet Works (IP, DNS, Ports, Routers)',
      'Intermediate: OSI & TCP/IP Models, TCP vs UDP',
      'Intermediate: HTTP/1.1, HTTP/2, REST, WebSockets, and TLS/HTTPS',
      'Intermediate: Virtual Memory, Paging, Caching, and File Systems',
      'Advanced: Cryptography Basics (Hashing, Symmetric, Asymmetric)',
      'Advanced: Authentication (Sessions, JWT, OAuth 2.0, Passkeys)',
      'Advanced: OWASP Top 10 (XSS, SQLi, CSRF, SSRF, Broken Auth)',
    ],
    notesSummary:
      'Great engineers understand what happens beneath their code: how the OS schedules threads, how packets cross networks, and how security protects users.',
    formulaSheet: [
      'TCP: Reliable ordered stream | UDP: Fast connectionless packets',
      'HTTPS = HTTP encrypted over TLS using asymmetric handshake + symmetric keys',
      'Passwords: Never store plaintext or MD5; use Argon2id or bcrypt',
    ],
  },

  'Git, DevOps & Cloud Basics': {
    chapterNumber: 22,
    title: 'Git, DevOps & Cloud Basics',
    description:
      'Collaborate cleanly with Git/GitHub, automate testing with CI/CD, containerize apps with Docker, and deploy to the cloud.',
    topics: [
      'Basic: Git Fundamentals (init, add, commit, status, log, diff)',
      'Basic: Branches, Merging, Pull Requests, and Conflict Resolution',
      'Intermediate: Rebasing, Stashing, Cherry-Pick, and Git Workflows',
      'Intermediate: Docker Containers, Images, Dockerfile, and Compose',
      'Intermediate: CI/CD Pipelines (Lint, Test, Build, Deploy)',
      'Advanced: Cloud Architecture (Compute, Storage, CDN, DNS, Env Vars)',
      'Advanced: Observability (Logs, Metrics, Traces, Alerting)',
      'Advanced: Kubernetes Concepts, Scaling, and Zero-Downtime Releases',
    ],
    notesSummary:
      'Modern software engineering goes beyond writing code: version control, automated pipelines, containers, and observability keep apps reliable in production.',
    formulaSheet: [
      'git switch -c feat/name -> git add -A -> git commit -m "msg" -> git push -u origin feat/name',
      'docker build -t app:latest . && docker run -p 3000:3000 app:latest',
      'CI/CD: Push -> Lint & Test -> Build Image -> Deploy -> Monitor',
    ],
  },

  'AI, ML & Modern Engineering': {
    chapterNumber: 23,
    title: 'AI, ML & Modern Engineering',
    description:
      'Go from math intuition and machine learning basics to neural networks, transformers, LLMs, RAG, and production AI apps.',
    topics: [
      'Basic: What Are AI, Machine Learning, and Deep Learning?',
      'Basic: Linear Algebra, Probability, and Gradient Descent Intuition',
      'Basic: Supervised vs Unsupervised vs Reinforcement Learning',
      'Intermediate: Data Cleaning, Feature Engineering, and Train/Test Split',
      'Intermediate: Classification, Regression, Trees, and Evaluation Metrics',
      'Intermediate: Neural Networks, Backpropagation, and Activations',
      'Advanced: Transformers, Self-Attention, and How LLMs Work',
      'Advanced: Prompt Engineering, Embeddings, and Vector Search (RAG)',
      'Advanced: Tool-Using AI Agents, Evals, Safety, and Deployment',
    ],
    notesSummary:
      'AI engineering blends classical software skills with data quality, statistical evaluation, and modern foundation models like transformers and RAG pipelines.',
    formulaSheet: [
      'Gradient Descent: w = w - learning_rate * dLoss/dw',
      'Attention(Q, K, V) = softmax((Q * K^T) / sqrt(d_k)) * V',
      'RAG Flow: Query -> Embed -> Retrieve Top-K Chunks -> Generate Grounded Answer',
    ],
  },
};

export const COMPUTER_CHAPTER_TITLES: string[] = Object.keys(COMPUTER_CHAPTER_DETAILS);

export function createComputerSubjectCourse(board: string, idPrefix: string): SubjectCourse {
  return {
    id: `${idPrefix}-computer`,
    subject: 'Computer',
    icon: '🖥️',
    accent: '#0EA5E9',
    bgLight: '#E0F2FE',
    description:
      'Complete Basic-to-Advanced lectures across every major language: HTML/CSS, JavaScript, TypeScript, Python, C, C++, Java, SQL, C#, PHP, Go, Rust, Kotlin, Swift, Dart, Ruby, Bash, R, DSA & AI.',
    board,
    chapters: COMPUTER_CHAPTER_TITLES,
  };
}
