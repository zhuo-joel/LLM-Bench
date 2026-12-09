import "./funcCases-DWACsE_G.js";
import "./i18n-UOfqGrty.js";
var kvv_cases_default = {
	walle: [
		{
			"suite": "TestAdditionalProperties",
			"line": 1,
			"schema": {
				"additionalProperties": true,
				"type": "object"
			}
		},
		{
			"suite": "TestAdditionalProperties",
			"line": 2,
			"schema": {
				"additionalProperties": false,
				"type": "object"
			}
		},
		{
			"suite": "TestAdditionalProperties",
			"line": 3,
			"schema": {
				"additionalProperties": { "type": "string" },
				"type": "object"
			}
		},
		{
			"suite": "TestAdditionalProperties",
			"line": 4,
			"schema": {
				"additionalProperties": {
					"properties": { "name": { "type": "string" } },
					"type": "object"
				},
				"type": "object"
			}
		},
		{
			"suite": "TestAdditionalProperties",
			"line": 5,
			"schema": {
				"additionalProperties": false,
				"properties": { "name": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestAnyOf",
			"line": 1,
			"schema": { "anyOf": [{ "type": "string" }, { "type": "number" }] }
		},
		{
			"suite": "TestAnyOf",
			"line": 2,
			"schema": { "anyOf": [{
				"properties": { "name": {
					"default": "John",
					"type": "string"
				} },
				"type": "object"
			}, {
				"properties": { "age": { "type": "integer" } },
				"type": "object"
			}] }
		},
		{
			"suite": "TestAnyOf",
			"line": 3,
			"schema": {
				"items": { "anyOf": [{ "type": "string" }, { "type": "number" }] },
				"type": "array"
			}
		},
		{
			"suite": "TestAnyOf",
			"line": 4,
			"schema": {
				"$defs": {
					"NumberType": { "type": "number" },
					"StringType": { "type": "string" }
				},
				"$id": "anyOf with refs",
				"anyOf": [{ "$ref": "#/$defs/StringType" }, { "$ref": "#/$defs/NumberType" }],
				"title": "anyOf with refs"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 1,
			"schema": {}
		},
		{
			"suite": "TestBasicTypes",
			"line": 2,
			"schema": { "type": [
				"string",
				"null",
				"integer",
				"boolean",
				"array",
				"object",
				"number"
			] }
		},
		{
			"suite": "TestBasicTypes",
			"line": 3,
			"schema": { "type": "string" }
		},
		{
			"suite": "TestBasicTypes",
			"line": 4,
			"schema": {
				"default": "hello",
				"description": "A string",
				"maxLength": 100,
				"minLength": 1,
				"pattern": "^[a-z]+$",
				"type": "string"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 5,
			"schema": {
				"default": 1.5,
				"description": "A number",
				"enum": [
					1,
					2.5,
					-3.7
				],
				"maximum": 10,
				"minimum": -10,
				"type": "number"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 6,
			"schema": {
				"default": 1,
				"description": "An integer",
				"enum": [
					1,
					2,
					3
				],
				"maximum": 10,
				"minimum": -10,
				"type": "integer"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 7,
			"schema": {
				"default": true,
				"description": "A boolean",
				"type": "boolean"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 8,
			"schema": {
				"default": null,
				"description": "A null value",
				"type": "null"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 9,
			"schema": {
				"default": [],
				"description": "An array",
				"items": { "type": "string" },
				"maxItems": 10,
				"minItems": 0,
				"type": "array"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 10,
			"schema": {
				"additionalProperties": false,
				"default": {
					"age": 30,
					"name": "John"
				},
				"description": "An object",
				"properties": {
					"age": { "type": "integer" },
					"name": { "type": "string" }
				},
				"required": ["name"],
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 11,
			"schema": {
				"properties": { "type": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 12,
			"schema": {
				"properties": { "user": {
					"properties": {
						"address": {
							"properties": {
								"city": { "type": "string" },
								"street": { "type": "string" }
							},
							"type": "object"
						},
						"name": { "type": "string" }
					},
					"type": "object"
				} },
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 13,
			"schema": {
				"items": {
					"items": {
						"default": "hello",
						"type": "string"
					},
					"type": "array"
				},
				"type": "array"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 14,
			"schema": {
				"properties": {
					"metadata": {
						"properties": {
							"created": {
								"default": "2021-01-01",
								"type": "string"
							},
							"modified": {
								"default": "2021-01-01",
								"type": "string"
							}
						},
						"type": "object"
					},
					"tags": {
						"items": { "type": "string" },
						"type": "array"
					}
				},
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 15,
			"schema": {
				"properties": {
					"a.b.c": { "type": "string" },
					"d.e.f": { "anyOf": [{ "type": "string" }, {
						"properties": { "g.f": { "type": "string" } },
						"type": "object"
					}] }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 16,
			"schema": {
				"properties": {
					"a/b/c": { "type": "string" },
					"d/e/f": { "anyOf": [{ "type": "string" }, {
						"properties": { "g/f": { "type": "string" } },
						"type": "object"
					}] }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 17,
			"schema": {
				"$defs": { "User": {
					"properties": { "name": { "type": "string" } },
					"type": "object"
				} },
				"properties": {
					"a/b/c": { "type": "string" },
					"d/e/f": { "anyOf": [{ "type": "string" }, {
						"properties": { "g/f": { "type": "string" } },
						"type": "object"
					}] }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 18,
			"schema": {
				"properties": { "enum": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 19,
			"schema": {
				"properties": { "items": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 20,
			"schema": {
				"properties": { "defs": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 21,
			"schema": {
				"properties": { "type": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 22,
			"schema": {
				"description": "A string type",
				"title": "String Type",
				"type": "string"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 23,
			"schema": {
				"enum": [
					"",
					" ",
					"\n",
					"	",
					"special\\chars"
				],
				"type": "string"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 24,
			"schema": {
				"enum": [
					0,
					1,
					-1,
					3.14,
					2.71828
				],
				"type": "number"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 25,
			"schema": {
				"enum": [true, false],
				"type": "boolean"
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 26,
			"schema": {
				"enum": ["value", null],
				"type": ["string", "null"]
			}
		},
		{
			"suite": "TestBasicTypes",
			"line": 27,
			"schema": {
				"properties": { "": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestDefs",
			"line": 1,
			"schema": {
				"$defs": { "User": {
					"properties": { "name": { "type": "string" } },
					"type": "object"
				} },
				"type": "object"
			}
		},
		{
			"suite": "TestDefs",
			"line": 2,
			"schema": {
				"$defs": {
					"db": {
						"additionalProperties": false,
						"type": "object"
					},
					"onePriv": {
						"enum": [
							"all",
							"insert",
							"delete",
							"select",
							"update",
							"truncate",
							"references",
							"trigger",
							"usage",
							"execute",
							"create"
						],
						"type": "string"
					},
					"privileges": {
						"items": {
							"additionalProperties": {
								"items": { "$ref": "#/$defs/onePriv" },
								"type": "array"
							},
							"type": "object"
						},
						"type": "array"
					},
					"schema": {
						"additionalProperties": false,
						"properties": {
							"description": { "type": "string" },
							"owner": { "type": "string" },
							"privileges": { "$ref": "#/$defs/privileges" }
						},
						"type": "object"
					}
				},
				"$ref": "#/$defs/db",
				"title": "JSON schema for Pyrseas yaml files"
			}
		},
		{
			"suite": "TestDescription",
			"line": 1,
			"schema": {
				"description": "This is a valid description",
				"type": "string"
			}
		},
		{
			"suite": "TestDescription",
			"line": 2,
			"schema": {
				"description": "",
				"type": "string"
			}
		},
		{
			"suite": "TestDescription",
			"line": 3,
			"schema": {
				"description": "Special chars: !@#$%^&*()_+-=[]{}|;':\",./<>?",
				"type": "string"
			}
		},
		{
			"suite": "TestDescription",
			"line": 4,
			"schema": {
				"description": "Line 1\nLine 2\nLine 3",
				"type": "string"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 1,
			"schema": { "type": "object" }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 2,
			"schema": {}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 3,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"\\nxxx\\n\\t\\r\\/\\\\\\b\\f": { "type": "string" },
					"\\uFACD": { "type": "string" },
					"鬒": { "type": "string" }
				},
				"required": [
					"\\uFACD",
					"鬒",
					"\\nxxx\\n\\t\\r\\/\\\\\\b\\f"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 4,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"\\nxxx\\n\\t\\r\\/\\\\\\b\\f": { "type": "string" },
					"\\uFACD": { "type": "string" },
					"鬒": { "type": "string" }
				},
				"required": [
					"\\uFACD",
					"鬒",
					"\\nxxx\\n\\t\\r\\/\\\\\\b\\f"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 5,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"extra key": { "type": "string" },
					"first name": { "type": "string" },
					"last_name": { "type": "string" },
					"num_seasons_in_nba": { "type": "integer" },
					"year_of_birth": { "type": "integer" },
					"year_of_nba": { "type": "integer" }
				},
				"required": [
					"first name",
					"last_name",
					"year_of_birth",
					"year_of_nba",
					"num_seasons_in_nba"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 6,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"extra key": { "type": "string" },
					"first name": { "type": "string" },
					"last_name": { "type": "string" },
					"num_seasons_in_nba": { "type": "integer" },
					"year_of_birth": { "type": "integer" },
					"year_of_nba": { "type": "integer" }
				},
				"required": [
					"first name",
					"last_name",
					"year_of_birth",
					"year_of_nba",
					"num_seasons_in_nba"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 7,
			"schema": {
				"properties": {
					"AAA": { "type": "string" },
					"BBB": { "type": "string" }
				},
				"required": ["AAA", "BBB"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 8,
			"schema": {
				"properties": {
					"AAA": { "type": "string" },
					"BBB": { "type": "string" }
				},
				"required": ["AAA", "BBB"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 9,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"AAA": { "type": "string" },
					"BBB": { "type": "string" },
					"x": { "type": "string" }
				},
				"required": [
					"AAA",
					"BBB",
					"x"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 10,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"AAA": { "type": "string" },
					"BBB": { "type": "string" },
					"x": { "type": "string" }
				},
				"required": [
					"AAA",
					"BBB",
					"x"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 11,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"AAA": { "type": "string" },
					"BBB": { "type": "string" },
					"x": { "type": "string" }
				},
				"required": ["AAA", "BBB"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 12,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"AAA": { "type": "string" },
					"BBB": { "type": "string" },
					"x": { "type": "string" }
				},
				"required": ["AAA", "BBB"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 13,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"first name": { "type": "string" },
					"last_name": { "type": "string" },
					"num_seasons_in_nba": { "type": "integer" },
					"year_of_birth": { "type": "integer" }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 14,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"first name": { "type": "string" },
					"last_name": { "type": "string" },
					"num_seasons_in_nba": { "type": "integer" },
					"year_of_birth": { "type": "integer" }
				},
				"required": [
					"first name",
					"last_name",
					"num_seasons_in_nba"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 15,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"a": { "type": "string" },
					"abc": { "type": "string" },
					"abcd": { "type": "string" },
					"abcde": { "type": "string" },
					"abc😊": { "type": "string" },
					"😊abc": { "type": "string" }
				},
				"required": [
					"a",
					"abcd",
					"abc",
					"abcde",
					"abc😊"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 16,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"XXX/YYY/ZZZ/GGG/HHHH": { "type": "string" },
					"first/name/A": { "type": "string" }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 17,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"XXX/YYY/ZZZ/GGG/HHHH": { "type": "string" },
					"first/name/A": { "type": "string" }
				},
				"required": ["first/name/A", "XXX/YYY/ZZZ/GGG/HHHH"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 18,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"first name": { "type": "string" },
					"last_name": { "type": "string" },
					"num_seasons_in_nba": { "type": "integer" },
					"year_of_birth": { "type": "integer" }
				},
				"required": [
					"first name",
					"last_name",
					"year_of_birth"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 19,
			"schema": { "type": "string" }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 20,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"extra": { "type": "string" },
					"location": { "type": "string" },
					"unit": { "type": ["string", "null"] }
				},
				"required": ["location", "unit"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 21,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"extra": { "type": "string" },
					"location": { "type": "string" },
					"unit": { "type": [
						"string",
						"null",
						"number",
						"boolean",
						"object"
					] }
				},
				"required": ["location", "unit"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 22,
			"schema": {
				"additionalProperties": false,
				"properties": { "xxx": {
					"enum": [true],
					"type": ["boolean", "null"]
				} },
				"required": ["xxx"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 23,
			"schema": {
				"properties": {
					"items": {
						"items": { "type": [
							"string",
							"boolean",
							"number",
							"object",
							"null"
						] },
						"type": "array"
					},
					"value": { "type": [
						"string",
						"number",
						"null"
					] }
				},
				"required": ["value", "items"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 24,
			"schema": {
				"additionalProperties": false,
				"properties": { " ": { "type": "string" } },
				"required": [" "],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 25,
			"schema": {
				"additionalProperties": false,
				"properties": { " H": { "type": "string" } },
				"required": [" H"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 26,
			"schema": {
				"additionalProperties": false,
				"properties": { "🧑🏾‍🤝‍🧑🏾": { "type": "string" } },
				"required": ["🧑🏾‍🤝‍🧑🏾"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 27,
			"schema": {
				"additionalProperties": false,
				"properties": { " 12😊d🧑🏾‍🤝‍🧑🏾abc😊": { "type": "string" } },
				"required": [" 12😊d🧑🏾‍🤝‍🧑🏾abc😊"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 28,
			"schema": {
				"additionalProperties": false,
				"properties": { " ㄑㄧㄡˊ ㄋㄧㄡ犇 猋 骉 蟲 麤 毳 淼 掱 焱垚 煊 烜 烜 煐 焓 烓 焺 炜 烓 abc123@": { "type": "string" } },
				"required": [" ㄑㄧㄡˊ ㄋㄧㄡ犇 猋 骉 蟲 麤 毳 淼 掱 焱垚 煊 烜 烜 煐 焓 烓 焺 炜 烓 abc123@"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 29,
			"schema": {
				"additionalProperties": false,
				"properties": { "3.55": { "type": "number" } },
				"required": ["3.55"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 30,
			"schema": {
				"additionalProperties": false,
				"properties": { "111": { "type": "integer" } },
				"required": ["111"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 31,
			"schema": {
				"additionalProperties": false,
				"properties": { "poseType": {
					"enum": [
						-2,
						-1,
						0,
						1,
						2,
						-22,
						-2222,
						-3
					],
					"type": "integer"
				} },
				"required": ["poseType"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 32,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"location": {
						"enum": [
							"beijing",
							"shanghai",
							"shenzheng"
						],
						"type": "string"
					},
					"name": { "type": "string" },
					"price": { "type": "integer" }
				},
				"required": ["name", "location"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 33,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"attr": {
						"enum": [
							"3.1",
							" a123🧑🏾‍🤝‍🧑🏾b",
							"200",
							"1",
							""
						],
						"type": "string"
					},
					"name": { "type": "string" },
					"price": { "type": "integer" }
				},
				"required": ["name", "attr"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 34,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"age": {
						"enum": [
							100,
							200,
							666666666,
							3.333333,
							3.4444444444444446
						],
						"type": "number"
					},
					"name": { "type": "string" },
					"price": { "type": "integer" }
				},
				"required": ["name", "age"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 35,
			"schema": {
				"enum": [
					"red",
					"green",
					"blue"
				],
				"type": "string"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 36,
			"schema": {
				"enum": [
					2,
					45,
					100,
					3.33
				],
				"type": "number"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 37,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"attr": {
						"enum": [
							"3.1",
							"",
							" a123🧑🏾‍🤝‍🧑🏾b",
							"200"
						],
						"type": "string"
					},
					"name": {
						"enum": ["Eggs", ""],
						"type": "string"
					},
					"price": { "type": "integer" }
				},
				"required": ["name", "attr"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 38,
			"schema": {
				"enum": [
					" true",
					"\\ntrue",
					"  false",
					"\\rnull",
					"\\ttrue",
					"  null",
					"  true",
					"  false",
					"\\r",
					"\\n",
					"\\t",
					" ",
					"  ",
					" a",
					" they",
					" \\n\\r\\t ",
					"\\",
					"\\t\\n\\r"
				],
				"type": "string"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 39,
			"schema": {
				"enum": [true, false],
				"type": "boolean"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 40,
			"schema": {
				"enum": [null],
				"type": "null"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 41,
			"schema": { "type": ["string", "number"] }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 42,
			"schema": { "type": "boolean" }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 43,
			"schema": { "type": "null" }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 44,
			"schema": {
				"additionalProperties": true,
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 45,
			"schema": {
				"additionalProperties": false,
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 46,
			"schema": {
				"additionalProperties": false,
				"properties": { "key1": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 47,
			"schema": {
				"additionalProperties": {},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 48,
			"schema": {
				"additionalProperties": { "type": "integer" },
				"properties": { "x": { "type": "string" } },
				"required": ["x"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 49,
			"schema": {
				"additionalProperties": { "type": "integer" },
				"properties": { "x": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 50,
			"schema": {
				"additionalProperties": { "type": "integer" },
				"properties": { "xxx": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 51,
			"schema": {
				"additionalProperties": {
					"enum": ["hello", "hi"],
					"type": "string"
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 52,
			"schema": {
				"additionalProperties": { "type": "string" },
				"properties": { "builtin": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 53,
			"schema": {
				"additionalProperties": { "type": "string" },
				"properties": { "builtin": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 54,
			"schema": {
				"additionalProperties": { "type": "string" },
				"properties": { "builtin": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 55,
			"schema": {
				"additionalProperties": { "type": "string" },
				"properties": { "builtin": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 56,
			"schema": {
				"additionalProperties": { "type": "string" },
				"properties": { "builtin": { "type": "number" } },
				"required": ["builtin"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 57,
			"schema": {
				"additionalProperties": {
					"additionalProperties": { "type": "string" },
					"type": "object"
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 58,
			"schema": {
				"additionalProperties": {
					"additionalProperties": {
						"enum": ["hello", "hi"],
						"type": "string"
					},
					"type": "object"
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 59,
			"schema": {
				"additionalProperties": {
					"additionalProperties": { "type": "string" },
					"type": "object"
				},
				"properties": { "builtin": { "type": "string" } },
				"required": ["builtin"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 60,
			"schema": {
				"additionalProperties": { "type": "string" },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 61,
			"schema": {
				"additionalProperties": {
					"additionalProperties": true,
					"properties": { "data": { "type": "string" } },
					"type": "object"
				},
				"properties": { "age": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 62,
			"schema": {
				"additionalProperties": {
					"additionalProperties": true,
					"type": "object"
				},
				"properties": { "age": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 63,
			"schema": {
				"additionalProperties": {
					"additionalProperties": true,
					"type": "object"
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 64,
			"schema": {
				"additionalProperties": {
					"additionalProperties": false,
					"type": "object"
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 65,
			"schema": {
				"additionalProperties": {
					"additionalProperties": true,
					"properties": { "data": { "type": "string" } },
					"type": "object"
				},
				"properties": { "data": { "type": "integer" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 66,
			"schema": {
				"additionalProperties": { "type": "string" },
				"properties": { "builtin": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 67,
			"schema": {
				"additionalProperties": {
					"properties": { "data": { "type": "string" } },
					"type": "object"
				},
				"properties": { "age": { "type": "number" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 68,
			"schema": {
				"additionalProperties": false,
				"properties": { "color": {
					"items": { "type": "string" },
					"type": "array"
				} },
				"required": ["color"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 69,
			"schema": {
				"items": { "anyOf": [{ "type": "string" }, { "type": "integer" }] },
				"type": "array"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 70,
			"schema": {
				"items": { "anyOf": [{
					"additionalProperties": false,
					"properties": {
						"name": { "type": "string" },
						"price": { "type": "number" }
					},
					"required": ["name", "price"],
					"type": "object"
				}, {
					"additionalProperties": false,
					"properties": {
						"model": { "type": "string" },
						"weight": { "type": "number" }
					},
					"required": ["model", "weight"],
					"type": "object"
				}] },
				"type": "array"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 71,
			"schema": {
				"additionalProperties": false,
				"properties": { "color": {
					"items": { "type": "string" },
					"minItems": 2,
					"type": "array"
				} },
				"required": ["color"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 72,
			"schema": {
				"items": { "type": "string" },
				"type": "array"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 73,
			"schema": {
				"additionalProperties": false,
				"properties": { "color": { "anyOf": [
					{
						"enum": ["red"],
						"type": "string"
					},
					{
						"enum": ["green"],
						"type": "string"
					},
					{
						"enum": ["blue"],
						"type": "string"
					}
				] } },
				"required": ["color"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 74,
			"schema": {
				"additionalProperties": false,
				"properties": { "shape": { "anyOf": [{
					"additionalProperties": false,
					"properties": { "circle": {
						"additionalProperties": false,
						"properties": { "radius": { "type": "number" } },
						"required": ["radius"],
						"type": "object"
					} },
					"required": ["circle"],
					"type": "object"
				}, {
					"additionalProperties": false,
					"properties": { "rectangle": {
						"additionalProperties": false,
						"properties": {
							"height": { "type": "number" },
							"width": { "type": "number" }
						},
						"required": ["width", "height"],
						"type": "object"
					} },
					"required": ["rectangle"],
					"type": "object"
				}] } },
				"required": ["shape"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 75,
			"schema": { "anyOf": [{
				"items": { "type": "string" },
				"type": "array"
			}, {
				"additionalProperties": false,
				"properties": {
					"age": { "type": "integer" },
					"name": { "type": "string" }
				},
				"required": ["name", "age"],
				"type": "object"
			}] }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 76,
			"schema": {
				"additionalProperties": false,
				"properties": { "data": { "anyOf": [{
					"items": { "type": "string" },
					"type": "array"
				}, {
					"additionalProperties": false,
					"properties": {
						"age": { "type": "integer" },
						"name": { "type": "string" }
					},
					"required": ["name", "age"],
					"type": "object"
				}] } },
				"required": ["data"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 77,
			"schema": {
				"additionalProperties": false,
				"properties": { "data": { "anyOf": [{
					"items": { "type": "string" },
					"type": "array"
				}, {
					"additionalProperties": false,
					"properties": {
						"age": { "type": "integer" },
						"info": { "anyOf": [{ "type": "string" }, { "type": "integer" }] },
						"name": { "type": "string" }
					},
					"required": ["name", "age"],
					"type": "object"
				}] } },
				"required": ["data"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 78,
			"schema": { "anyOf": [{
				"additionalProperties": false,
				"properties": { "foo": { "type": "string" } },
				"required": ["foo"],
				"type": "object"
			}, {
				"additionalProperties": false,
				"properties": { "bar": { "type": "number" } },
				"required": ["bar"],
				"type": "object"
			}] }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 79,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"lang": {
						"enum": ["Chinese", "English"],
						"type": "string"
					},
					"limit": { "type": "integer" },
					"qs": {
						"anyOf": [{ "type": "string" }, {
							"items": { "type": "string" },
							"type": "array"
						}],
						"description": "place your query or queries here"
					}
				},
				"required": ["qs"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 80,
			"schema": {
				"additionalProperties": false,
				"description": "A product from Acme's catalog",
				"properties": {
					"dimensions": {
						"additionalProperties": false,
						"properties": {
							"height": { "type": "number" },
							"length": {
								"additionalProperties": false,
								"properties": {
									"raw_length": { "type": "number" },
									"stride": { "type": "number" }
								},
								"required": ["stride", "raw_length"],
								"type": "object"
							},
							"width": { "type": "number" }
						},
						"required": [
							"length",
							"width",
							"height"
						],
						"type": "object"
					},
					"price": {
						"description": "The price of the product",
						"type": "number"
					},
					"productId": {
						"description": "The unique identifier for a product",
						"type": "integer"
					},
					"productName": {
						"description": "Name of the product",
						"type": "string"
					},
					"tags": {
						"description": "Tags for the product",
						"items": { "type": "string" },
						"minItems": 1,
						"type": "array"
					}
				},
				"required": [
					"productId",
					"productName",
					"price"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 81,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"member": {
						"additionalProperties": false,
						"properties": {
							"addr": {
								"additionalProperties": false,
								"properties": {
									"country": { "type": "string" },
									"street": { "type": "string" }
								},
								"type": "object"
							},
							"phone": { "type": "string" }
						},
						"required": ["phone", "addr"],
						"type": "object"
					},
					"name": { "type": "string" }
				},
				"required": ["member", "name"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 82,
			"schema": {
				"description": "A product from Acme's catalog",
				"type": "string"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 83,
			"schema": {
				"$defs": {
					"build": {
						"description": "",
						"properties": {
							"bundle": { "type": "boolean" },
							"esBuildPath": { "type": "string" },
							"esbuildVersion": { "type": "string" },
							"externals": { "type": "array" },
							"injects": { "type": "array" },
							"jsxFactory": { "type": "string" },
							"jsxFragment": { "type": "string" },
							"minify": { "type": "boolean" },
							"outDir": { "type": "string" },
							"target": { "type": "string" }
						},
						"type": "object"
					},
					"devServer": {
						"description": "",
						"properties": {
							"autoStart": { "type": "boolean" },
							"liveReload": { "type": "boolean" },
							"mountDirectories": { "type": "object" },
							"port": { "type": "integer" },
							"useSSL": { "type": "boolean" },
							"watchConfig": {
								"properties": {
									"directories": { "type": "array" },
									"extensions": { "type": "array" }
								},
								"type": "object"
							}
						},
						"type": "object"
					},
					"fable": {
						"properties": {
							"autoStart": { "type": "boolean" },
							"extension": { "type": "string" },
							"outDir": { "type": "string" },
							"project": { "type": "string" }
						},
						"type": "object"
					}
				},
				"properties": {
					"build": { "$ref": "#/$defs/build" },
					"devServer": { "$ref": "#/$defs/devServer" },
					"fable": { "$ref": "#/$defs/fable" },
					"index": { "type": "string" },
					"packages": { "type": "object" }
				},
				"required": ["index"],
				"title": "Perla",
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 84,
			"schema": { "anyOf": [{
				"items": { "anyOf": [{
					"items": { "anyOf": [{ "type": "object" }, { "type": "string" }] },
					"type": "array"
				}] },
				"type": "array"
			}, {
				"items": { "anyOf": [{
					"items": {
						"enum": [
							59,
							62,
							65
						],
						"type": "number"
					},
					"type": "array"
				}] },
				"type": "array"
			}] }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 85,
			"schema": { "anyOf": [{
				"items": { "type": "boolean" },
				"type": "array"
			}, {
				"items": {
					"items": {
						"enum": [
							1,
							2,
							3
						],
						"type": "integer"
					},
					"type": "array"
				},
				"type": "array"
			}] }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 86,
			"schema": { "anyOf": [{
				"items": { "anyOf": [{
					"items": { "anyOf": [{ "type": "object" }, { "type": "string" }] },
					"type": "array"
				}] },
				"type": "array"
			}] }
		},
		{
			"suite": "TestEnforcerCases",
			"line": 87,
			"schema": {
				"items": {
					"items": {
						"enum": [
							1,
							2,
							3
						],
						"type": "integer"
					},
					"type": "array"
				},
				"type": "array"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 88,
			"schema": {
				"items": { "anyOf": [
					{
						"enum": [-73],
						"type": "number"
					},
					{
						"enum": [-2.2250738585072014],
						"type": "number"
					},
					{
						"maximum": 33333,
						"type": "integer"
					}
				] },
				"maxItems": 4,
				"minItems": 0,
				"type": "array"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 89,
			"schema": {
				"$defs": { "step": {
					"additionalProperties": false,
					"properties": {
						"explanation": { "type": "string" },
						"output": { "type": "string" }
					},
					"required": ["explanation", "output"],
					"type": "object"
				} },
				"additionalProperties": false,
				"properties": {
					"final_answer": { "type": "string" },
					"steps": {
						"items": { "$ref": "#/$defs/step" },
						"type": "array"
					}
				},
				"required": ["steps", "final_answer"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 90,
			"schema": {
				"$defs": {
					"Addr": {
						"properties": {
							"city": { "type": "string" },
							"country": { "type": "string" },
							"street": { "type": "string" }
						},
						"required": [
							"country",
							"city",
							"street"
						],
						"type": "object"
					},
					"ParentObject": {
						"properties": { "child": { "type": "string" } },
						"type": "object"
					}
				},
				"properties": {
					"address": { "$ref": "#/$defs/Addr" },
					"parent": { "$ref": "#/$defs/ParentObject" }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 91,
			"schema": {
				"$defs": {
					"address": {
						"properties": {
							"city": { "type": "string" },
							"postal": { "$ref": "#/$defs/postal" },
							"street": { "type": "string" }
						},
						"required": ["street", "city"],
						"type": "object"
					},
					"contact": {
						"properties": {
							"email": { "type": "string" },
							"phone": { "type": "string" }
						},
						"required": ["email"],
						"type": "object"
					},
					"person": {
						"properties": {
							"address": { "$ref": "#/$defs/address" },
							"contact": { "$ref": "#/$defs/contact" },
							"name": { "type": "string" }
						},
						"required": [
							"name",
							"contact",
							"address"
						],
						"type": "object"
					},
					"postal": {
						"properties": {
							"code": { "type": "string" },
							"country": { "type": "string" }
						},
						"required": ["code", "country"],
						"type": "object"
					}
				},
				"properties": { "employee": { "$ref": "#/$defs/person" } },
				"required": ["employee"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 92,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"attributes": {
						"description": "Arbitrary attributes for the UI component, suitable for any element",
						"items": {
							"additionalProperties": false,
							"properties": {
								"name": {
									"description": "The name of the attribute, for example onClick or className",
									"type": "string"
								},
								"value": {
									"description": "The value of the attribute",
									"type": "string"
								}
							},
							"required": ["name", "value"],
							"type": "object"
						},
						"type": "array"
					},
					"children": {
						"description": "Nested UI components",
						"items": { "$ref": "#" },
						"type": "array"
					},
					"label": {
						"description": "The label of the UI component, used for buttons or form fields",
						"type": "string"
					},
					"type_info": {
						"description": "The type of the UI component",
						"enum": [
							"div",
							"button",
							"header",
							"section",
							"field",
							"form"
						],
						"type": "string"
					}
				},
				"required": [
					"type_info",
					"label",
					"children",
					"attributes"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 93,
			"schema": {
				"$defs": { "mySchema": {
					"additionalProperties": false,
					"properties": {
						"child": { "$ref": "#/$defs/mySchema" },
						"name": { "type": "string" }
					},
					"type": "object"
				} },
				"properties": { "root": { "$ref": "#/$defs/mySchema" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 94,
			"schema": {
				"$defs": { "linked_list_node": {
					"additionalProperties": false,
					"properties": {
						"next": { "anyOf": [{ "$ref": "#/$defs/linked_list_node" }, { "type": "null" }] },
						"value": { "type": "number" }
					},
					"required": ["value", "next"],
					"type": "object"
				} },
				"additionalProperties": false,
				"properties": { "linked_list": { "$ref": "#/$defs/linked_list_node" } },
				"required": ["linked_list"],
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 95,
			"schema": {
				"$defs": {
					"mySchema": {
						"$ref": "#/$defs/mySchema2",
						"description": "mySchema"
					},
					"mySchema2": {
						"$ref": "#/$defs/mySchema3",
						"title": "mySchema2"
					},
					"mySchema3": { "type": "number" }
				},
				"properties": { "name": { "$ref": "#/$defs/mySchema" } },
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 96,
			"schema": {
				"$defs": {
					"a": { "$ref": "#/$defs/c" },
					"b": { "$ref": "#/$defs/c" },
					"c": { "type": "string" }
				},
				"anyOf": [{ "$ref": "#/$defs/a" }, { "$ref": "#/$defs/b" }]
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 97,
			"schema": {
				"$defs": {
					"a": { "$ref": "#/$defs/c" },
					"b": { "$ref": "#/$defs/c" },
					"c": { "type": "string" }
				},
				"properties": {
					"address": { "anyOf": [{ "$ref": "#/$defs/a" }, { "$ref": "#/$defs/b" }] },
					"name": { "anyOf": [{ "$ref": "#/$defs/a" }, { "$ref": "#/$defs/b" }] }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestEnforcerCases",
			"line": 98,
			"schema": {
				"enum": [
					"fontawesome/brands/42-group",
					"fontawesome/brands/500px",
					"fontawesome/brands/accessible-icon",
					"fontawesome/brands/accusoft",
					"fontawesome/brands/adn",
					"fontawesome/brands/adversal",
					"fontawesome/brands/affiliatetheme",
					"fontawesome/brands/airbnb",
					"fontawesome/brands/algolia",
					"fontawesome/brands/alipay",
					"fontawesome/brands/amazon-pay",
					"fontawesome/brands/amazon",
					"fontawesome/brands/amilia",
					"fontawesome/brands/android",
					"fontawesome/brands/angellist",
					"fontawesome/brands/angrycreative",
					"fontawesome/brands/angular",
					"fontawesome/brands/app-store-ios",
					"fontawesome/brands/app-store",
					"fontawesome/brands/apper",
					"fontawesome/brands/apple-pay",
					"fontawesome/brands/apple",
					"fontawesome/brands/artstation",
					"fontawesome/brands/asymmetrik",
					"fontawesome/brands/atlassian",
					"fontawesome/brands/audible",
					"fontawesome/brands/autoprefixer",
					"fontawesome/brands/avianex",
					"fontawesome/brands/aviato",
					"fontawesome/brands/aws",
					"fontawesome/brands/bandcamp",
					"fontawesome/brands/battle-net",
					"fontawesome/brands/behance",
					"fontawesome/brands/bilibili",
					"fontawesome/brands/bimobject",
					"fontawesome/brands/bitbucket",
					"fontawesome/brands/bitcoin",
					"fontawesome/brands/bity",
					"fontawesome/brands/black-tie",
					"fontawesome/brands/blackberry",
					"fontawesome/brands/blogger-b",
					"fontawesome/brands/blogger",
					"fontawesome/brands/bluetooth-b",
					"fontawesome/brands/bluetooth",
					"fontawesome/brands/bootstrap",
					"fontawesome/brands/bots",
					"fontawesome/brands/btc",
					"fontawesome/brands/buffer",
					"fontawesome/brands/buromobelexperte",
					"fontawesome/brands/buy-n-large",
					"fontawesome/brands/buysellads",
					"fontawesome/brands/canadian-maple-leaf",
					"fontawesome/brands/cc-amazon-pay",
					"fontawesome/brands/cc-amex",
					"fontawesome/brands/cc-apple-pay",
					"fontawesome/brands/cc-diners-club",
					"fontawesome/brands/cc-discover",
					"fontawesome/brands/cc-jcb",
					"fontawesome/brands/cc-mastercard",
					"fontawesome/brands/cc-paypal",
					"fontawesome/brands/cc-stripe",
					"fontawesome/brands/cc-visa",
					"fontawesome/brands/centercode",
					"fontawesome/brands/centos",
					"fontawesome/brands/chrome",
					"fontawesome/brands/chromecast",
					"fontawesome/brands/cloudflare",
					"fontawesome/brands/cloudscale",
					"fontawesome/brands/cloudsmith",
					"fontawesome/brands/cloudversify",
					"fontawesome/brands/cmplid",
					"fontawesome/brands/codepen",
					"fontawesome/brands/codiepie",
					"fontawesome/brands/confluence",
					"fontawesome/brands/connectdevelop",
					"fontawesome/brands/contao",
					"fontawesome/brands/cotton-bureau",
					"fontawesome/brands/cpanel",
					"fontawesome/brands/creative-commons-by",
					"fontawesome/brands/creative-commons-nc-eu",
					"fontawesome/brands/creative-commons-nc-jp",
					"fontawesome/brands/creative-commons-nc",
					"fontawesome/brands/creative-commons-nd",
					"fontawesome/brands/creative-commons-pd-alt",
					"fontawesome/brands/creative-commons-pd",
					"fontawesome/brands/creative-commons-remix",
					"fontawesome/brands/creative-commons-sa",
					"fontawesome/brands/creative-commons-sampling-plus",
					"fontawesome/brands/creative-commons-sampling",
					"fontawesome/brands/creative-commons-share",
					"fontawesome/brands/creative-commons-zero",
					"fontawesome/brands/creative-commons",
					"fontawesome/brands/critical-role",
					"fontawesome/brands/css3-alt",
					"fontawesome/brands/css3",
					"fontawesome/brands/cuttlefish",
					"fontawesome/brands/d-and-d-beyond",
					"fontawesome/brands/d-and-d",
					"fontawesome/brands/dailymotion",
					"fontawesome/brands/dashcube",
					"fontawesome/brands/debian",
					"fontawesome/brands/deezer",
					"fontawesome/brands/delicious",
					"fontawesome/brands/deploydog",
					"fontawesome/brands/deskpro",
					"fontawesome/brands/dev",
					"fontawesome/brands/deviantart",
					"fontawesome/brands/dhl",
					"fontawesome/brands/diaspora",
					"fontawesome/brands/digg",
					"fontawesome/brands/digital-ocean",
					"fontawesome/brands/discord",
					"fontawesome/brands/discourse",
					"fontawesome/brands/dochub",
					"fontawesome/brands/docker",
					"fontawesome/brands/draft2digital",
					"fontawesome/brands/dribbble",
					"fontawesome/brands/dropbox",
					"fontawesome/brands/drupal",
					"fontawesome/brands/dyalog",
					"fontawesome/brands/earlybirds",
					"fontawesome/brands/ebay",
					"fontawesome/brands/edge-legacy",
					"fontawesome/brands/edge",
					"fontawesome/brands/elementor",
					"fontawesome/brands/ello",
					"fontawesome/brands/ember",
					"fontawesome/brands/empire",
					"fontawesome/brands/envira",
					"fontawesome/brands/erlang",
					"fontawesome/brands/ethereum",
					"fontawesome/brands/etsy",
					"fontawesome/brands/evernote",
					"fontawesome/brands/expeditedssl",
					"fontawesome/brands/facebook-f",
					"fontawesome/brands/facebook-messenger",
					"fontawesome/brands/facebook",
					"fontawesome/brands/fantasy-flight-games",
					"fontawesome/brands/fedex",
					"fontawesome/brands/fedora",
					"fontawesome/brands/figma",
					"fontawesome/brands/firefox-browser",
					"fontawesome/brands/firefox",
					"fontawesome/brands/first-order-alt",
					"fontawesome/brands/first-order",
					"fontawesome/brands/firstdraft",
					"fontawesome/brands/flickr",
					"fontawesome/brands/flipboard",
					"fontawesome/brands/fly",
					"fontawesome/brands/font-awesome",
					"fontawesome/brands/fonticons-fi",
					"fontawesome/brands/fonticons",
					"fontawesome/brands/fort-awesome-alt",
					"fontawesome/brands/fort-awesome",
					"fontawesome/brands/forumbee",
					"fontawesome/brands/foursquare",
					"fontawesome/brands/free-code-camp",
					"fontawesome/brands/freebsd",
					"fontawesome/brands/fulcrum",
					"fontawesome/brands/galactic-republic",
					"fontawesome/brands/galactic-senate",
					"fontawesome/brands/get-pocket",
					"fontawesome/brands/gg-circle",
					"fontawesome/brands/gg",
					"fontawesome/brands/git-alt",
					"fontawesome/brands/git",
					"fontawesome/brands/github-alt",
					"fontawesome/brands/github",
					"fontawesome/brands/gitkraken",
					"fontawesome/brands/gitlab",
					"fontawesome/brands/gitter",
					"fontawesome/brands/glide-g",
					"fontawesome/brands/glide",
					"fontawesome/brands/gofore",
					"fontawesome/brands/golang",
					"fontawesome/brands/goodreads-g",
					"fontawesome/brands/goodreads",
					"fontawesome/brands/google-drive",
					"fontawesome/brands/google-pay",
					"fontawesome/brands/google-play",
					"fontawesome/brands/google-plus-g",
					"fontawesome/brands/google-plus",
					"fontawesome/brands/google-wallet",
					"fontawesome/brands/google",
					"fontawesome/brands/gratipay",
					"fontawesome/brands/grav",
					"fontawesome/brands/gripfire",
					"fontawesome/brands/grunt",
					"fontawesome/brands/guilded",
					"fontawesome/brands/gulp",
					"fontawesome/brands/hacker-news",
					"fontawesome/brands/hackerrank",
					"fontawesome/brands/hashnode",
					"fontawesome/brands/hips",
					"fontawesome/brands/hire-a-helper",
					"fontawesome/brands/hive",
					"fontawesome/brands/hooli",
					"fontawesome/brands/hornbill",
					"fontawesome/brands/hotjar",
					"fontawesome/brands/houzz",
					"fontawesome/brands/html5",
					"fontawesome/brands/hubspot",
					"fontawesome/brands/ideal",
					"fontawesome/brands/imdb",
					"fontawesome/brands/instagram",
					"fontawesome/brands/instalod",
					"fontawesome/brands/intercom",
					"fontawesome/brands/internet-explorer",
					"fontawesome/brands/invision",
					"fontawesome/brands/ioxhost",
					"fontawesome/brands/itch-io",
					"fontawesome/brands/itunes-note",
					"fontawesome/brands/itunes",
					"fontawesome/brands/java",
					"fontawesome/brands/jedi-order",
					"fontawesome/brands/jenkins",
					"fontawesome/brands/jira",
					"fontawesome/brands/joget",
					"fontawesome/brands/joomla",
					"fontawesome/brands/js",
					"fontawesome/brands/jsfiddle",
					"fontawesome/brands/kaggle",
					"fontawesome/brands/keybase",
					"fontawesome/brands/keycdn",
					"fontawesome/brands/kickstarter-k",
					"fontawesome/brands/kickstarter",
					"fontawesome/brands/korvue",
					"fontawesome/brands/laravel",
					"fontawesome/brands/lastfm",
					"fontawesome/brands/leanpub",
					"fontawesome/brands/less",
					"fontawesome/brands/line",
					"fontawesome/brands/linkedin-in",
					"fontawesome/brands/linkedin",
					"fontawesome/brands/linode",
					"fontawesome/brands/linux",
					"fontawesome/brands/lyft",
					"fontawesome/brands/magento",
					"fontawesome/brands/mailchimp",
					"fontawesome/brands/mandalorian",
					"fontawesome/brands/markdown",
					"fontawesome/brands/mastodon",
					"fontawesome/brands/maxcdn",
					"fontawesome/brands/mdb",
					"fontawesome/brands/medapps",
					"fontawesome/brands/medium",
					"fontawesome/brands/medrt",
					"fontawesome/brands/meetup",
					"fontawesome/brands/megaport",
					"fontawesome/brands/mendeley",
					"fontawesome/brands/meta",
					"fontawesome/brands/microblog",
					"fontawesome/brands/microsoft",
					"fontawesome/brands/mix",
					"fontawesome/brands/mixcloud",
					"fontawesome/brands/mixer",
					"fontawesome/brands/mizuni",
					"fontawesome/brands/modx",
					"fontawesome/brands/monero",
					"fontawesome/brands/napster",
					"fontawesome/brands/neos",
					"fontawesome/brands/nfc-directional",
					"fontawesome/brands/nfc-symbol",
					"fontawesome/brands/nimblr",
					"fontawesome/brands/node-js",
					"fontawesome/brands/node",
					"fontawesome/brands/npm",
					"fontawesome/brands/ns8",
					"fontawesome/brands/nutritionix",
					"fontawesome/brands/octopus-deploy",
					"fontawesome/brands/odnoklassniki",
					"fontawesome/brands/odysee",
					"fontawesome/brands/old-republic",
					"fontawesome/brands/opencart",
					"fontawesome/brands/openid",
					"fontawesome/brands/opera",
					"fontawesome/brands/optin-monster",
					"fontawesome/brands/orcid",
					"fontawesome/brands/osi",
					"fontawesome/brands/padlet",
					"fontawesome/brands/page4",
					"fontawesome/brands/pagelines",
					"fontawesome/brands/palfed",
					"fontawesome/brands/patreon",
					"fontawesome/brands/paypal",
					"fontawesome/brands/perbyte",
					"fontawesome/brands/periscope",
					"fontawesome/brands/phabricator",
					"fontawesome/brands/phoenix-framework",
					"fontawesome/brands/phoenix-squadron",
					"fontawesome/brands/php",
					"fontawesome/brands/pied-piper-alt",
					"fontawesome/brands/pied-piper-hat",
					"fontawesome/brands/pied-piper-pp",
					"fontawesome/brands/pied-piper",
					"fontawesome/brands/pinterest-p",
					"fontawesome/brands/pinterest",
					"fontawesome/brands/pix",
					"fontawesome/brands/playstation",
					"fontawesome/brands/product-hunt",
					"fontawesome/brands/pushed",
					"fontawesome/brands/python",
					"fontawesome/brands/qq",
					"fontawesome/brands/quinscape",
					"fontawesome/brands/quora",
					"fontawesome/brands/r-project",
					"fontawesome/brands/raspberry-pi",
					"fontawesome/brands/ravelry",
					"fontawesome/brands/react",
					"fontawesome/brands/reacteurope",
					"fontawesome/brands/readme",
					"fontawesome/brands/rebel",
					"fontawesome/brands/red-river",
					"fontawesome/brands/reddit-alien",
					"fontawesome/brands/reddit",
					"fontawesome/brands/redhat",
					"fontawesome/brands/renren",
					"fontawesome/brands/replyd",
					"fontawesome/brands/researchgate",
					"fontawesome/brands/resolving",
					"fontawesome/brands/rev",
					"fontawesome/brands/rocketchat",
					"fontawesome/brands/rockrms",
					"fontawesome/brands/rust",
					"fontawesome/brands/safari",
					"fontawesome/brands/salesforce",
					"fontawesome/brands/sass",
					"fontawesome/brands/schlix",
					"fontawesome/brands/screenpal",
					"fontawesome/brands/scribd",
					"fontawesome/brands/searchengin",
					"fontawesome/brands/sellcast",
					"fontawesome/brands/sellsy",
					"fontawesome/brands/servicestack",
					"fontawesome/brands/shirtsinbulk",
					"fontawesome/brands/shopify",
					"fontawesome/brands/shopware",
					"fontawesome/brands/simplybuilt",
					"fontawesome/brands/sistrix",
					"fontawesome/brands/sith",
					"fontawesome/brands/sitrox",
					"fontawesome/brands/sketch",
					"fontawesome/brands/skyatlas",
					"fontawesome/brands/skype",
					"fontawesome/brands/slack",
					"fontawesome/brands/slideshare",
					"fontawesome/brands/snapchat",
					"fontawesome/brands/soundcloud",
					"fontawesome/brands/sourcetree",
					"fontawesome/brands/space-awesome",
					"fontawesome/brands/speakap",
					"fontawesome/brands/speaker-deck",
					"fontawesome/brands/spotify",
					"fontawesome/brands/square-behance",
					"fontawesome/brands/square-dribbble",
					"fontawesome/brands/square-facebook",
					"fontawesome/brands/square-font-awesome-stroke",
					"fontawesome/brands/square-font-awesome",
					"fontawesome/brands/square-git",
					"fontawesome/brands/square-github",
					"fontawesome/brands/square-gitlab",
					"fontawesome/brands/square-google-plus",
					"fontawesome/brands/square-hacker-news",
					"fontawesome/brands/square-instagram",
					"fontawesome/brands/square-js",
					"fontawesome/brands/square-lastfm",
					"fontawesome/brands/square-odnoklassniki",
					"fontawesome/brands/square-pied-piper",
					"fontawesome/brands/square-pinterest",
					"fontawesome/brands/square-reddit",
					"fontawesome/brands/square-snapchat",
					"fontawesome/brands/square-steam",
					"fontawesome/brands/square-threads",
					"fontawesome/brands/square-tumblr",
					"fontawesome/brands/square-twitter",
					"fontawesome/brands/square-viadeo",
					"fontawesome/brands/square-vimeo",
					"fontawesome/brands/square-whatsapp",
					"fontawesome/brands/square-x-twitter",
					"fontawesome/brands/square-xing",
					"fontawesome/brands/square-youtube",
					"fontawesome/brands/squarespace",
					"fontawesome/brands/stack-exchange",
					"fontawesome/brands/stack-overflow",
					"fontawesome/brands/stackpath",
					"fontawesome/brands/staylinked",
					"fontawesome/brands/steam-symbol",
					"fontawesome/brands/steam",
					"fontawesome/brands/sticker-mule",
					"fontawesome/brands/strava",
					"fontawesome/brands/stripe-s",
					"fontawesome/brands/stripe",
					"fontawesome/brands/stubber",
					"fontawesome/brands/studiovinari",
					"fontawesome/brands/stumbleupon-circle",
					"fontawesome/brands/stumbleupon",
					"fontawesome/brands/superpowers",
					"fontawesome/brands/supple",
					"fontawesome/brands/suse",
					"fontawesome/brands/swift",
					"fontawesome/brands/symfony",
					"fontawesome/brands/teamspeak",
					"fontawesome/brands/telegram",
					"fontawesome/brands/tencent-weibo",
					"fontawesome/brands/the-red-yeti",
					"fontawesome/brands/themeco",
					"fontawesome/brands/themeisle",
					"fontawesome/brands/think-peaks",
					"fontawesome/brands/threads",
					"fontawesome/brands/tiktok",
					"fontawesome/brands/trade-federation",
					"fontawesome/brands/trello",
					"fontawesome/brands/tumblr",
					"fontawesome/brands/twitch",
					"fontawesome/brands/twitter",
					"fontawesome/brands/typo3",
					"fontawesome/brands/uber",
					"fontawesome/brands/ubuntu",
					"fontawesome/brands/uikit",
					"fontawesome/brands/umbraco",
					"fontawesome/brands/uncharted",
					"fontawesome/brands/uniregistry",
					"fontawesome/brands/unity",
					"fontawesome/brands/unsplash",
					"fontawesome/brands/untappd",
					"fontawesome/brands/ups",
					"fontawesome/brands/usb",
					"fontawesome/brands/usps",
					"fontawesome/brands/ussunnah",
					"fontawesome/brands/vaadin",
					"fontawesome/brands/viacoin",
					"fontawesome/brands/viadeo",
					"fontawesome/brands/viber",
					"fontawesome/brands/vimeo-v",
					"fontawesome/brands/vimeo",
					"fontawesome/brands/vine",
					"fontawesome/brands/vk",
					"fontawesome/brands/vnv",
					"fontawesome/brands/vuejs",
					"fontawesome/brands/watchman-monitoring",
					"fontawesome/brands/waze",
					"fontawesome/brands/weebly",
					"fontawesome/brands/weibo",
					"fontawesome/brands/weixin",
					"fontawesome/brands/whatsapp",
					"fontawesome/brands/whmcs",
					"fontawesome/brands/wikipedia-w",
					"fontawesome/brands/windows",
					"fontawesome/brands/wirsindhandwerk",
					"fontawesome/brands/wix",
					"fontawesome/brands/wizards-of-the-coast",
					"fontawesome/brands/wodu",
					"fontawesome/brands/wolf-pack-battalion",
					"fontawesome/brands/wordpress-simple",
					"fontawesome/brands/wordpress",
					"fontawesome/brands/wpbeginner",
					"fontawesome/brands/wpexplorer",
					"fontawesome/brands/wpforms",
					"fontawesome/brands/wpressr",
					"fontawesome/brands/x-twitter",
					"fontawesome/brands/xbox",
					"fontawesome/brands/xing",
					"fontawesome/brands/y-combinator",
					"fontawesome/brands/yahoo",
					"fontawesome/brands/yammer",
					"fontawesome/brands/yandex-international",
					"fontawesome/brands/yandex",
					"fontawesome/brands/yarn",
					"fontawesome/brands/yelp",
					"fontawesome/brands/yoast",
					"fontawesome/brands/youtube",
					"fontawesome/brands/zhihu",
					"fontawesome/regular/address-book",
					"fontawesome/regular/address-card",
					"fontawesome/regular/bell-slash",
					"fontawesome/regular/bell",
					"fontawesome/regular/bookmark",
					"fontawesome/regular/building",
					"fontawesome/regular/calendar-check",
					"fontawesome/regular/calendar-days",
					"fontawesome/regular/calendar-minus",
					"fontawesome/regular/calendar-plus",
					"fontawesome/regular/calendar-xmark",
					"fontawesome/regular/calendar",
					"fontawesome/regular/chart-bar",
					"fontawesome/regular/chess-bishop",
					"fontawesome/regular/chess-king",
					"fontawesome/regular/chess-knight",
					"fontawesome/regular/chess-pawn",
					"fontawesome/regular/chess-queen",
					"fontawesome/regular/chess-rook",
					"fontawesome/regular/circle-check",
					"fontawesome/regular/circle-dot",
					"fontawesome/regular/circle-down",
					"fontawesome/regular/circle-left",
					"fontawesome/regular/circle-pause",
					"fontawesome/regular/circle-play",
					"fontawesome/regular/circle-question",
					"fontawesome/regular/circle-right",
					"fontawesome/regular/circle-stop",
					"fontawesome/regular/circle-up",
					"fontawesome/regular/circle-user",
					"fontawesome/regular/circle-xmark",
					"fontawesome/regular/circle",
					"fontawesome/regular/clipboard",
					"fontawesome/regular/clock",
					"fontawesome/regular/clone",
					"fontawesome/regular/closed-captioning",
					"fontawesome/regular/comment-dots",
					"fontawesome/regular/comment",
					"fontawesome/regular/comments",
					"fontawesome/regular/compass",
					"fontawesome/regular/copy",
					"fontawesome/regular/copyright",
					"fontawesome/regular/credit-card",
					"fontawesome/regular/envelope-open",
					"fontawesome/regular/envelope",
					"fontawesome/regular/eye-slash",
					"fontawesome/regular/eye",
					"fontawesome/regular/face-angry",
					"fontawesome/regular/face-dizzy",
					"fontawesome/regular/face-flushed",
					"fontawesome/regular/face-frown-open",
					"fontawesome/regular/face-frown",
					"fontawesome/regular/face-grimace",
					"fontawesome/regular/face-grin-beam-sweat",
					"fontawesome/regular/face-grin-beam",
					"fontawesome/regular/face-grin-hearts",
					"fontawesome/regular/face-grin-squint-tears",
					"fontawesome/regular/face-grin-squint",
					"fontawesome/regular/face-grin-stars",
					"fontawesome/regular/face-grin-tears",
					"fontawesome/regular/face-grin-tongue-squint",
					"fontawesome/regular/face-grin-tongue-wink",
					"fontawesome/regular/face-grin-tongue",
					"fontawesome/regular/face-grin-wide",
					"fontawesome/regular/face-grin-wink",
					"fontawesome/regular/face-grin",
					"fontawesome/regular/face-kiss-beam",
					"fontawesome/regular/face-kiss-wink-heart",
					"fontawesome/regular/face-kiss",
					"fontawesome/regular/face-laugh-beam",
					"fontawesome/regular/face-laugh-squint",
					"fontawesome/regular/face-laugh-wink",
					"fontawesome/regular/face-laugh",
					"fontawesome/regular/face-meh-blank",
					"fontawesome/regular/face-meh",
					"fontawesome/regular/face-rolling-eyes",
					"fontawesome/regular/face-sad-cry",
					"fontawesome/regular/face-sad-tear",
					"fontawesome/regular/face-smile-beam",
					"fontawesome/regular/face-smile-wink",
					"fontawesome/regular/face-smile",
					"fontawesome/regular/face-surprise",
					"fontawesome/regular/face-tired",
					"fontawesome/regular/file-audio",
					"fontawesome/regular/file-code",
					"fontawesome/regular/file-excel",
					"fontawesome/regular/file-image",
					"fontawesome/regular/file-lines",
					"fontawesome/regular/file-pdf",
					"fontawesome/regular/file-powerpoint",
					"fontawesome/regular/file-video",
					"fontawesome/regular/file-word",
					"fontawesome/regular/file-zipper",
					"fontawesome/regular/file",
					"fontawesome/regular/flag",
					"fontawesome/regular/floppy-disk",
					"fontawesome/regular/folder-closed",
					"fontawesome/regular/folder-open",
					"fontawesome/regular/folder",
					"fontawesome/regular/font-awesome",
					"fontawesome/regular/futbol",
					"fontawesome/regular/gem",
					"fontawesome/regular/hand-back-fist",
					"fontawesome/regular/hand-lizard",
					"fontawesome/regular/hand-peace",
					"fontawesome/regular/hand-point-down",
					"fontawesome/regular/hand-point-left",
					"fontawesome/regular/hand-point-right",
					"fontawesome/regular/hand-point-up",
					"fontawesome/regular/hand-pointer",
					"fontawesome/regular/hand-scissors",
					"fontawesome/regular/hand-spock",
					"fontawesome/regular/hand",
					"fontawesome/regular/handshake",
					"fontawesome/regular/hard-drive",
					"fontawesome/regular/heart",
					"fontawesome/regular/hospital",
					"fontawesome/regular/hourglass-half",
					"fontawesome/regular/hourglass",
					"fontawesome/regular/id-badge",
					"fontawesome/regular/id-card",
					"fontawesome/regular/image",
					"fontawesome/regular/images",
					"fontawesome/regular/keyboard",
					"fontawesome/regular/lemon",
					"fontawesome/regular/life-ring",
					"fontawesome/regular/lightbulb",
					"fontawesome/regular/map"
				],
				"type": "string"
			}
		},
		{
			"suite": "TestID",
			"line": 1,
			"schema": {
				"$id": "http://example.com/schema.json",
				"type": "object"
			}
		},
		{
			"suite": "TestID",
			"line": 2,
			"schema": {
				"$id": "my-schema",
				"type": "string"
			}
		},
		{
			"suite": "TestID",
			"line": 3,
			"schema": {
				"$id": "#user",
				"type": "object"
			}
		},
		{
			"suite": "TestID",
			"line": 4,
			"schema": {
				"$id": "",
				"type": "object"
			}
		},
		{
			"suite": "TestID",
			"line": 5,
			"schema": {
				"$id": "https://example.com/schemas/user#/definitions/name",
				"type": "object"
			}
		},
		{
			"suite": "TestID",
			"line": 6,
			"schema": {
				"$id": "https://example.com/schemas/user#/$defs/name",
				"type": "object"
			}
		},
		{
			"suite": "TestKeywordsValidation",
			"line": 1,
			"schema": { "anyOf": [{ "type": "boolean" }, { "type": "boolean" }] }
		},
		{
			"suite": "TestKeywordsValidation",
			"line": 2,
			"schema": { "anyOf": [{ "type": "null" }, { "type": "null" }] }
		},
		{
			"suite": "TestNestedDefsDepth",
			"line": 1,
			"schema": {
				"$defs": { "level1": {
					"additionalProperties": {
						"properties": { "nested_prop": { "type": "number" } },
						"type": "object"
					},
					"properties": { "regular_prop": { "type": "string" } },
					"type": "object"
				} },
				"type": "object"
			}
		},
		{
			"suite": "TestNestedDefsDepth",
			"line": 2,
			"schema": {
				"$defs": { "group": {
					"items": {
						"additionalProperties": { "$ref": "#/$defs/group/items" },
						"properties": { "data": { "type": "string" } },
						"type": "object"
					},
					"type": "array"
				} },
				"properties": { "root": { "$ref": "#/$defs/group/items" } },
				"type": "object"
			}
		},
		{
			"suite": "TestNestedDefsDepth",
			"line": 3,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"attributes": {
						"description": "Arbitrary attributes for the UI component, suitable for any element",
						"items": {
							"additionalProperties": false,
							"properties": {
								"name": {
									"description": "The name of the attribute, for example onClick or className",
									"type": "string"
								},
								"value": {
									"description": "The value of the attribute",
									"type": "string"
								}
							},
							"required": ["name", "value"],
							"type": "object"
						},
						"type": "array"
					},
					"children": {
						"description": "Nested UI components",
						"items": { "$ref": "#" },
						"type": "array"
					},
					"label": {
						"description": "The label of the UI component, used for buttons or form fields",
						"type": "string"
					},
					"type_info": {
						"description": "The type of the UI component",
						"enum": [
							"div",
							"button",
							"header",
							"section",
							"field",
							"form"
						],
						"type": "string"
					}
				},
				"required": [
					"type_info",
					"label",
					"children",
					"attributes"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestNestedDefsDepth",
			"line": 4,
			"schema": {
				"$defs": { "mySchema": {
					"additionalProperties": false,
					"properties": {
						"child": { "$ref": "#/$defs/mySchema" },
						"name": { "type": "string" }
					},
					"type": "object"
				} },
				"properties": { "root": { "$ref": "#/$defs/mySchema" } },
				"type": "object"
			}
		},
		{
			"suite": "TestNumberFormat",
			"line": 1,
			"schema": {
				"enum": [
					1,
					2,
					3
				],
				"type": "number"
			}
		},
		{
			"suite": "TestNumberFormat",
			"line": 2,
			"schema": {
				"enum": [
					-1,
					0,
					1
				],
				"type": "number"
			}
		},
		{
			"suite": "TestNumberFormat",
			"line": 3,
			"schema": {
				"enum": [1.23, 4.56],
				"type": "number"
			}
		},
		{
			"suite": "TestNumberFormat",
			"line": 4,
			"schema": {
				"enum": [
					-1.23,
					0,
					1.23
				],
				"type": "number"
			}
		},
		{
			"suite": "TestNumberFormat",
			"line": 5,
			"schema": {
				"enum": [
					1,
					2.5,
					3,
					4.5
				],
				"type": "number"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 1,
			"schema": {
				"maxLength": 10,
				"minLength": 0,
				"type": "string"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 2,
			"schema": {
				"maxLength": 5,
				"minLength": 5,
				"type": "string"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 3,
			"schema": {
				"minLength": 0xe8d4a50fff,
				"type": "string"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 4,
			"schema": {
				"maxLength": 5e6,
				"type": "string"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 5,
			"schema": {
				"maximum": 10,
				"minimum": -10,
				"type": "number"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 6,
			"schema": {
				"maximum": 20.333333333,
				"minimum": -10.5111111,
				"type": "number"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 7,
			"schema": {
				"maximum": 0,
				"minimum": 0,
				"type": "integer"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 8,
			"schema": {
				"maximum": 1e16,
				"type": "integer"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 9,
			"schema": {
				"minimum": -1e6,
				"type": "integer"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 10,
			"schema": {
				"items": { "type": "string" },
				"maxItems": 10,
				"minItems": 0,
				"type": "array"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 11,
			"schema": {
				"items": { "type": "string" },
				"maxItems": 3,
				"minItems": 3,
				"type": "array"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 12,
			"schema": {
				"items": { "type": "integer" },
				"maxItems": 3,
				"type": "array"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 13,
			"schema": {
				"items": { "type": "integer" },
				"maxItems": 3,
				"type": "array"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 14,
			"schema": {
				"minLength": 5,
				"type": "string"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 15,
			"schema": {
				"maxLength": 10,
				"type": "string"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 16,
			"schema": {
				"minimum": 0,
				"type": "number"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 17,
			"schema": {
				"maximum": 100,
				"type": "number"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 18,
			"schema": {
				"items": { "type": "string" },
				"minItems": 1,
				"type": "array"
			}
		},
		{
			"suite": "TestRangeConstraints",
			"line": 19,
			"schema": {
				"items": { "type": "string" },
				"maxItems": 10,
				"type": "array"
			}
		},
		{
			"suite": "TestRefInProperties",
			"line": 1,
			"schema": {
				"$defs": {
					"Address": {
						"properties": {
							"city": { "type": "string" },
							"street": { "type": "string" }
						},
						"type": "object"
					},
					"ParentObject": {
						"properties": { "id": { "type": "string" } },
						"type": "object"
					},
					"Tag": { "type": "string" }
				},
				"properties": {
					"address": { "$ref": "#/$defs/Address" },
					"parent": { "$ref": "#/$defs/ParentObject" },
					"tags": {
						"items": { "$ref": "#/$defs/Tag" },
						"type": "array"
					}
				},
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 1,
			"schema": {
				"$defs": { "User": {
					"properties": { "name": { "type": "string" } },
					"type": "object"
				} },
				"properties": { "user": { "$ref": "#/$defs/User" } },
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 2,
			"schema": {
				"$defs": { "Node": {
					"properties": {
						"next": { "anyOf": [{ "type": "null" }, { "$ref": "#/$defs/Node" }] },
						"value": { "type": "string" }
					},
					"type": "object"
				} },
				"properties": { "node": { "$ref": "#/$defs/Node" } },
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 3,
			"schema": {
				"$defs": {
					"Address": {
						"properties": { "street": { "type": "string" } },
						"type": "object"
					},
					"User": {
						"properties": { "name": { "type": "string" } },
						"type": "object"
					}
				},
				"properties": {
					"address": { "$ref": "#/$defs/Address" },
					"user": { "$ref": "#/$defs/User" }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 4,
			"schema": {
				"$defs": {
					"a": {
						"properties": { "y": { "$ref": "#/$defs/b" } },
						"type": "object"
					},
					"b": {
						"properties": { "z": { "$ref": "#/$defs/a" } },
						"type": "object"
					}
				},
				"properties": { "x": { "$ref": "#/$defs/a" } },
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 5,
			"schema": {
				"$defs": { "Node": { "anyOf": [{ "type": "string" }, {
					"properties": { "next": { "$ref": "#/$defs/Node" } },
					"required": ["next"],
					"type": "object"
				}] } },
				"properties": { "value": { "anyOf": [{ "type": "string" }, {
					"properties": { "next": { "$ref": "#/$defs/Node" } },
					"required": ["next"],
					"type": "object"
				}] } },
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 6,
			"schema": {
				"$defs": { "Node": {
					"properties": { "next": { "$ref": "#/$defs/Node" } },
					"type": "object"
				} },
				"properties": { "node": { "$ref": "#/$defs/Node" } },
				"required": ["node"],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 7,
			"schema": {
				"$defs": { "Node": {
					"properties": { "next": { "$ref": "#/$defs/Node" } },
					"type": "object"
				} },
				"properties": { "xxx": { "$ref": "#/$defs/Node" } },
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 8,
			"schema": {
				"additionalProperties": false,
				"properties": {
					"attributes": {
						"description": "Arbitrary attributes for the UI component, suitable for any element",
						"items": {
							"additionalProperties": false,
							"properties": {
								"name": {
									"description": "The name of the attribute, for example onClick or className",
									"type": "string"
								},
								"value": {
									"description": "The value of the attribute",
									"type": "string"
								}
							},
							"required": ["name", "value"],
							"type": "object"
						},
						"type": "array"
					},
					"children": {
						"description": "Nested UI components",
						"items": { "$ref": "#" },
						"type": "array"
					},
					"label": {
						"description": "The label of the UI component, used for buttons or form fields",
						"type": "string"
					},
					"type_info": {
						"description": "The type of the UI component",
						"enum": [
							"div",
							"button",
							"header",
							"section",
							"field",
							"form"
						],
						"type": "string"
					}
				},
				"required": [
					"type_info",
					"label",
					"children",
					"attributes"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 9,
			"schema": {
				"$defs": { "Def_0": {
					"description": "Schema structure data definition",
					"items": { "anyOf": [{
						"items": { "anyOf": [
							{ "type": "null" },
							{ "type": "object" },
							{ "type": "string" }
						] },
						"type": "array"
					}, {
						"properties": { "lmGuD": { "type": "object" } },
						"required": ["lmGuD"],
						"type": "object"
					}] },
					"type": "array"
				} },
				"description": "Example structure schema property",
				"properties": {
					"JOvrn": { "$ref": "#/$defs/Def_0" },
					"riiIj": {
						"properties": { "MEaFc": {
							"items": { "type": "boolean" },
							"type": "array"
						} },
						"required": ["MEaFc"],
						"type": "object"
					},
					"vXhVI": {
						"additionalProperties": false,
						"properties": { "mFlXV": {
							"properties": { "xWcek": { "type": "null" } },
							"required": ["xWcek"],
							"type": "object"
						} },
						"required": ["mFlXV"],
						"type": "object"
					}
				},
				"required": ["riiIj"],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 10,
			"schema": {
				"$defs": {
					"game": {
						"description": "Loosely based off the example in the README",
						"properties": {
							"black_id": { "$ref": "#/$defs/player/properties/id" },
							"date_played": { "type": ["string"] },
							"game_record": { "type": ["string"] },
							"game_server": { "type": ["string"] },
							"rated": { "type": ["boolean"] },
							"white_id": { "$ref": "#/$defs/player/properties/id" }
						},
						"title": "Game",
						"type": ["object"]
					},
					"player": {
						"description": "I copied the database table here, didn't document any endpoints here.",
						"properties": {
							"id": {
								"description": "this could be a uuid to make it db agnostic",
								"type": ["number"]
							},
							"name": {
								"description": "should this be expanded to first_name, last_name?",
								"type": ["string"]
							},
							"server_id": {
								"description": "not sure if this should be exposed, im just copying the table definition",
								"type": ["number"]
							},
							"token": {
								"description": "im totally guessing that this is a uuid",
								"type": ["string"]
							}
						},
						"title": "Player",
						"type": ["object"]
					}
				},
				"properties": {
					"game": { "$ref": "#/$defs/game" },
					"player": { "$ref": "#/$defs/player" }
				},
				"type": ["object"]
			}
		},
		{
			"suite": "TestReferences",
			"line": 11,
			"schema": {
				"$defs": { "TreeNode": {
					"properties": {
						"children": {
							"items": { "anyOf": [{ "type": ["null"] }, { "$ref": "#/$defs/TreeNode" }] },
							"type": ["array"]
						},
						"value": { "type": ["string"] }
					},
					"required": ["value"],
					"type": ["object"]
				} },
				"properties": { "root": { "$ref": "#/$defs/TreeNode" } },
				"type": ["object"]
			}
		},
		{
			"suite": "TestReferences",
			"line": 12,
			"schema": {
				"$defs": { "Node": {
					"properties": {
						"next": { "$ref": "#/$defs/Node" },
						"value": { "type": ["string"] }
					},
					"required": ["value"],
					"type": ["object"]
				} },
				"properties": { "node": { "$ref": "#/$defs/Node" } },
				"type": ["object"]
			}
		},
		{
			"suite": "TestReferences",
			"line": 13,
			"schema": {
				"$defs": { "ArrayWithTermination": {
					"items": { "anyOf": [{ "type": ["string"] }, {
						"properties": { "next": { "$ref": "#/$defs/ArrayWithTermination" } },
						"type": ["object"]
					}] },
					"type": ["array"]
				} },
				"properties": { "data": { "$ref": "#/$defs/ArrayWithTermination" } },
				"type": ["object"]
			}
		},
		{
			"suite": "TestReferences",
			"line": 14,
			"schema": {
				"properties": {
					"child": { "$ref": "#" },
					"name": { "type": "string" }
				},
				"required": ["name"],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 15,
			"schema": {
				"properties": { "node": { "anyOf": [{ "type": "null" }, {
					"properties": {
						"next": { "$ref": "#" },
						"value": { "type": "string" }
					},
					"required": ["next"],
					"type": "object"
				}] } },
				"required": ["node"],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 16,
			"schema": {
				"properties": {
					"child": { "$ref": "#" },
					"name": { "type": "string" }
				},
				"required": ["name"],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 17,
			"schema": {
				"properties": {
					"optional_prop": {
						"properties": { "self_ref": { "$ref": "#" } },
						"type": "object"
					},
					"required_prop": { "type": "string" }
				},
				"required": ["required_prop"],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 18,
			"schema": {
				"required": [],
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 19,
			"schema": {
				"properties": {
					"a": { "type": "string" },
					"b": { "$ref": "#/properties/a" }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 20,
			"schema": {
				"properties": {
					"current_step": {
						"description": "step",
						"minLength": 1,
						"type": "string"
					},
					"final_summary": {
						"$ref": "#/properties/current_step",
						"description": "summary"
					}
				},
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 21,
			"schema": {
				"properties": {
					"list": {
						"items": { "type": "string" },
						"type": "array"
					},
					"one": { "$ref": "#/properties/list/items" }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 22,
			"schema": {
				"$defs": { "S": { "type": "string" } },
				"properties": {
					"a": { "$ref": "#/$defs/S" },
					"b": { "type": "integer" },
					"c": { "$ref": "#/properties/b" }
				},
				"type": "object"
			}
		},
		{
			"suite": "TestReferences",
			"line": 23,
			"schema": {
				"type": ["object"],
				"properties": { "root": { "$ref": "#/$defs/Level1" } },
				"required": ["root"],
				"$defs": {
					"Level1": {
						"type": ["object"],
						"properties": { "level2": { "$ref": "#/$defs/Level2" } },
						"required": ["level2"]
					},
					"Level2": {
						"type": ["array"],
						"items": {
							"type": ["object"],
							"properties": { "level3": { "$ref": "#/$defs/Level3" } },
							"required": ["level3"]
						}
					},
					"Level3": {
						"type": ["object"],
						"properties": { "level1": { "$ref": "#/$defs/Level1" } },
						"required": ["level1"]
					}
				}
			}
		},
		{
			"suite": "TestReferences",
			"line": 24,
			"schema": {
				"type": ["object"],
				"properties": { "data": { "$ref": "#/$defs/InfiniteArray" } },
				"required": ["data"],
				"$defs": { "InfiniteArray": {
					"type": ["array"],
					"items": {
						"type": ["object"],
						"properties": { "element": { "$ref": "#/$defs/InfiniteArray" } },
						"required": ["element"]
					}
				} }
			}
		},
		{
			"suite": "TestReferences",
			"line": 25,
			"schema": {
				"type": "object",
				"properties": {
					"name": { "type": "string" },
					"children": {
						"type": "array",
						"items": { "$ref": "#" }
					}
				},
				"required": ["children"]
			}
		},
		{
			"suite": "TestRequired",
			"line": 1,
			"schema": {
				"properties": { "name": { "type": "string" } },
				"required": [],
				"type": "object"
			}
		},
		{
			"suite": "TestRequired",
			"line": 2,
			"schema": {
				"properties": { "name": { "type": "string" } },
				"required": ["name"],
				"type": "object"
			}
		},
		{
			"suite": "TestRequired",
			"line": 3,
			"schema": {
				"properties": {
					"age": { "type": "integer" },
					"email": { "type": "string" },
					"name": { "type": "string" }
				},
				"required": [
					"name",
					"age",
					"email"
				],
				"type": "object"
			}
		},
		{
			"suite": "TestRequired",
			"line": 4,
			"schema": {
				"properties": { "user": {
					"properties": {
						"id": { "type": "string" },
						"info": { "type": "string" }
					},
					"required": ["id"],
					"type": "object"
				} },
				"type": "object"
			}
		},
		{
			"suite": "TestRequired",
			"line": 5,
			"schema": {
				"$defs": {
					"FlightInfo": {
						"properties": {
							"date": {
								"description": "The date for the flight in the format 'YYYY-MM-DD', such as '2024-05-01'.",
								"title": "Date",
								"type": "string"
							},
							"flight_number": {
								"description": "Flight number, such as 'HAT001'.",
								"title": "Flight Number",
								"type": "string"
							}
						},
						"required": ["flight_number", "date"],
						"title": "FlightInfo",
						"type": "object"
					},
					"Passenger": {
						"properties": {
							"dob": {
								"description": "Date of birth in YYYY-MM-DD format",
								"title": "Dob",
								"type": "string"
							},
							"first_name": {
								"description": "Passenger's first name",
								"title": "First Name",
								"type": "string"
							},
							"last_name": {
								"description": "Passenger's last name",
								"title": "Last Name",
								"type": "string"
							}
						},
						"required": [
							"first_name",
							"last_name",
							"dob"
						],
						"title": "Passenger",
						"type": "object"
					},
					"Payment": {
						"properties": {
							"amount": {
								"description": "Payment amount in dollars",
								"title": "Amount",
								"type": "integer"
							},
							"payment_id": {
								"description": "Unique identifier for the payment",
								"title": "Payment Id",
								"type": "string"
							}
						},
						"required": ["payment_id", "amount"],
						"title": "Payment",
						"type": "object"
					}
				},
				"properties": {
					"cabin": {
						"description": "The cabin class such as 'basic_economy', 'economy', or 'business'.",
						"enum": [
							"business",
							"economy",
							"basic_economy"
						],
						"title": "Cabin",
						"type": "string"
					},
					"destination": {
						"description": "The IATA code for the destination city such as 'JFK'.",
						"title": "Destination",
						"type": "string"
					},
					"flight_type": {
						"description": "The type of flight such as 'one_way' or 'round_trip'.",
						"enum": ["round_trip", "one_way"],
						"title": "Flight Type",
						"type": "string"
					},
					"flights": {
						"description": "An array of objects containing details about each piece of flight.",
						"items": { "anyOf": [{ "$ref": "#/$defs/FlightInfo" }, { "type": "object" }] },
						"title": "Flights",
						"type": "array"
					},
					"insurance": {
						"description": "Whether the reservation has insurance.",
						"enum": ["yes", "no"],
						"title": "Insurance",
						"type": "string"
					},
					"nonfree_baggages": {
						"description": "The number of non-free baggage items to book the reservation.",
						"title": "Nonfree Baggages",
						"type": "integer"
					},
					"origin": {
						"description": "The IATA code for the origin city such as 'SFO'.",
						"title": "Origin",
						"type": "string"
					},
					"passengers": {
						"description": "An array of objects containing details about each passenger.",
						"items": { "anyOf": [{ "$ref": "#/$defs/Passenger" }, { "type": "object" }] },
						"title": "Passengers",
						"type": "array"
					},
					"payment_methods": {
						"description": "An array of objects containing details about each payment method.",
						"items": { "anyOf": [{ "$ref": "#/$defs/Payment" }, { "type": "object" }] },
						"title": "Payment Methods",
						"type": "array"
					},
					"total_baggages": {
						"description": "The total number of baggage items to book the reservation.",
						"title": "Total Baggages",
						"type": "integer"
					},
					"user_id": {
						"description": "The ID of the user to book the reservation such as 'sara_doe_496'.",
						"title": "User Id",
						"type": "string"
					}
				},
				"required": [
					"user_id",
					"origin",
					"destination",
					"flight_type",
					"cabin",
					"flights",
					"passengers",
					"payment_methods",
					"total_baggages",
					"nonfree_baggages",
					"insurance"
				],
				"title": "parameters",
				"type": "object"
			}
		},
		{
			"suite": "TestRequired",
			"line": 6,
			"schema": {
				"properties": {
					"": { "type": "string" },
					"name": { "type": "string" }
				},
				"required": ["name", ""],
				"type": "object"
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 1,
			"schema": {
				"properties": {
					"age": { "type": "integer" },
					"name": { "type": "string" }
				},
				"required": ["name"],
				"type": ["object"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 2,
			"schema": {
				"items": { "type": "string" },
				"maxItems": 10,
				"minItems": 0,
				"type": ["array"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 3,
			"schema": {
				"maxLength": 100,
				"minLength": 1,
				"type": ["string"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 4,
			"schema": {
				"maximum": 10,
				"minimum": -10,
				"type": ["number"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 5,
			"schema": {
				"maximum": 10,
				"minimum": -10,
				"type": ["integer"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 6,
			"schema": { "type": ["boolean"] }
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 7,
			"schema": { "type": ["null"] }
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 8,
			"schema": {
				"properties": { "user": {
					"properties": {
						"address": {
							"properties": {
								"city": { "type": ["string"] },
								"street": { "type": ["string"] }
							},
							"type": ["object"]
						},
						"name": { "type": ["string"] }
					},
					"type": ["object"]
				} },
				"type": ["object"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 9,
			"schema": {
				"items": {
					"items": {
						"enum": ["a", "b"],
						"minLength": 1,
						"type": ["string"]
					},
					"type": ["array"]
				},
				"type": ["array"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 10,
			"schema": {
				"properties": {
					"metadata": {
						"properties": {
							"created": { "type": ["string"] },
							"modified": { "type": ["string"] }
						},
						"type": ["object"]
					},
					"tags": {
						"items": { "type": ["string"] },
						"type": ["array"]
					}
				},
				"type": ["object"]
			}
		},
		{
			"suite": "TestSingleTypeInArray",
			"line": 11,
			"schema": {
				"$defs": { "TypeAsList": {
					"properties": { "name": { "type": ["string"] } },
					"type": ["object"]
				} },
				"properties": {
					"data": { "anyOf": [
						{ "type": ["string"] },
						{ "type": ["integer"] },
						{
							"properties": { "value": { "type": ["string"] } },
							"type": ["object"]
						}
					] },
					"reference": { "$ref": "#/$defs/TypeAsList" }
				},
				"type": ["object"]
			}
		},
		{
			"suite": "TestTypeLocation",
			"line": 1,
			"schema": { "anyOf": [{ "type": "string" }, { "type": "number" }] }
		},
		{
			"suite": "TestTypeLocation",
			"line": 2,
			"schema": {
				"items": { "type": "string" },
				"type": "array"
			}
		}
	],
	go: [
		{
			"id": "anyof_type_sibling",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"type": "string",
					"anyOf": [{ "minLength": 1 }, { "maxLength": 9 }]
				} }
			},
			"canonical": {
				"properties": { "v": { "anyOf": [{
					"minLength": 1,
					"type": "string"
				}, {
					"maxLength": 9,
					"type": "string"
				}] } },
				"type": "object"
			}
		},
		{
			"id": "anyof_branch_type_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"type": "string",
					"anyOf": [{ "minLength": 1 }, { "type": "integer" }]
				} }
			},
			"canonical": {
				"properties": { "v": { "anyOf": [{
					"minLength": 1,
					"type": "string"
				}] } },
				"type": "object"
			}
		},
		{
			"id": "anyof_all_branches_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"type": "string",
					"anyOf": [{ "type": "integer" }, { "type": "boolean" }]
				} }
			},
			"canonical": {
				"properties": { "v": {} },
				"type": "object"
			}
		},
		{
			"id": "anyof_ref_branch_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"type": "string",
					"anyOf": [{ "$ref": "#/$defs/S" }]
				} },
				"$defs": { "S": { "type": "number" } }
			},
			"canonical": {
				"$defs": { "S": { "type": "number" } },
				"properties": { "v": {} },
				"type": "object"
			}
		},
		{
			"id": "anyof_merge_min_length",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"minLength": 20,
					"anyOf": [{
						"type": "string",
						"minLength": 10
					}]
				} }
			},
			"canonical": {
				"properties": { "v": { "anyOf": [{
					"minLength": 20,
					"type": "string"
				}] } },
				"type": "object"
			}
		},
		{
			"id": "anyof_annotation",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"description": "x",
					"anyOf": [{ "type": "string" }, { "type": "integer" }]
				} }
			},
			"canonical": {
				"properties": { "v": {
					"anyOf": [{ "type": "string" }, { "type": "integer" }],
					"description": "x"
				} },
				"type": "object"
			}
		},
		{
			"id": "required_partial_undeclared",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "a": { "type": "string" } },
				"required": ["a", "b"]
			},
			"canonical": {
				"properties": { "a": { "type": "string" } },
				"required": ["a"],
				"type": "object"
			}
		},
		{
			"id": "required_empty_name_undeclared",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "a": { "type": "string" } },
				"required": ["a", ""]
			},
			"canonical": {
				"properties": { "a": { "type": "string" } },
				"required": ["a"],
				"type": "object"
			}
		},
		{
			"id": "required_all_undeclared",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "a": { "type": "string" } },
				"required": ["b"]
			},
			"canonical": {
				"properties": { "a": { "type": "string" } },
				"type": "object"
			}
		},
		{
			"id": "required_without_properties",
			"accepted": true,
			"schema": {
				"type": "object",
				"required": ["a"]
			},
			"canonical": { "type": "object" }
		},
		{
			"id": "required_non_object",
			"accepted": true,
			"schema": {
				"type": "string",
				"required": ["a"]
			},
			"canonical": { "type": "string" }
		},
		{
			"id": "enum_partial_type_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"type": "string",
					"enum": [
						"a",
						1,
						"b"
					]
				} }
			},
			"canonical": {
				"properties": { "v": {
					"enum": ["a", "b"],
					"type": "string"
				} },
				"type": "object"
			}
		},
		{
			"id": "enum_all_type_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": {
					"type": ["null"],
					"enum": [false]
				} }
			},
			"canonical": {
				"properties": { "v": { "type": ["null"] } },
				"type": "object"
			}
		},
		{
			"id": "anyof_required_partial_undeclared",
			"accepted": true,
			"schema": { "anyOf": [{
				"type": "object",
				"properties": { "a": { "type": "string" } },
				"required": ["a", "b"]
			}] },
			"canonical": { "anyOf": [{
				"properties": { "a": { "type": "string" } },
				"required": ["a"],
				"type": "object"
			}] }
		},
		{
			"id": "anyof_required_all_undeclared",
			"accepted": true,
			"schema": { "anyOf": [{
				"type": "object",
				"properties": { "a": { "type": "string" } },
				"required": ["b"]
			}] },
			"canonical": { "anyOf": [{
				"properties": { "a": { "type": "string" } },
				"type": "object"
			}] }
		},
		{
			"id": "anyof_enum_partial_type_conflict",
			"accepted": true,
			"schema": { "anyOf": [{
				"type": "string",
				"enum": ["a", 1]
			}] },
			"canonical": { "anyOf": [{
				"enum": ["a"],
				"type": "string"
			}] }
		},
		{
			"id": "anyof_enum_all_type_conflict",
			"accepted": true,
			"schema": { "anyOf": [{
				"type": ["null"],
				"enum": [false]
			}] },
			"canonical": { "anyOf": [{ "type": ["null"] }] }
		},
		{
			"id": "anyof_nested_parent_constraint",
			"accepted": true,
			"schema": { "anyOf": [{
				"type": "string",
				"anyOf": [{ "minLength": 1 }, { "maxLength": 9 }]
			}] },
			"canonical": { "anyOf": [{ "anyOf": [{
				"minLength": 1,
				"type": "string"
			}, {
				"maxLength": 9,
				"type": "string"
			}] }] }
		},
		{
			"id": "bound_min_length_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "a": {
					"type": "string",
					"minLength": 10,
					"maxLength": 2
				} }
			},
			"canonical": {
				"properties": { "a": {} },
				"type": "object"
			}
		},
		{
			"id": "bound_minimum_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "a": {
					"type": "integer",
					"minimum": 10,
					"maximum": 2
				} }
			},
			"canonical": {
				"properties": { "a": {} },
				"type": "object"
			}
		},
		{
			"id": "bound_min_items_conflict",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "a": {
					"type": "array",
					"minItems": 10,
					"maxItems": 2,
					"items": { "type": "string" }
				} }
			},
			"canonical": {
				"properties": { "a": {} },
				"type": "object"
			}
		},
		{
			"id": "recursion_optional_self",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "node": { "$ref": "#/$defs/N" } },
				"$defs": { "N": {
					"type": "object",
					"properties": { "next": { "$ref": "#/$defs/N" } }
				} }
			},
			"canonical": {
				"$defs": { "N": {
					"properties": { "next": { "$ref": "#/$defs/N" } },
					"type": "object"
				} },
				"properties": { "node": { "$ref": "#/$defs/N" } },
				"type": "object"
			}
		},
		{
			"id": "recursion_required_array_empty",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "children": {
					"type": "array",
					"items": { "$ref": "#" }
				} },
				"required": ["children"]
			},
			"canonical": {
				"properties": { "children": {
					"items": { "$ref": "#" },
					"type": "array"
				} },
				"required": ["children"],
				"type": "object"
			}
		},
		{
			"id": "recursion_mutual_array_empty",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "root": { "$ref": "#/$defs/L1" } },
				"required": ["root"],
				"$defs": {
					"L1": {
						"type": "object",
						"properties": { "level2": { "$ref": "#/$defs/L2" } },
						"required": ["level2"]
					},
					"L2": {
						"type": "array",
						"items": { "$ref": "#/$defs/L1" }
					}
				}
			},
			"canonical": {
				"$defs": {
					"L1": {
						"properties": { "level2": { "$ref": "#/$defs/L2" } },
						"required": ["level2"],
						"type": "object"
					},
					"L2": {
						"items": { "$ref": "#/$defs/L1" },
						"type": "array"
					}
				},
				"properties": { "root": { "$ref": "#/$defs/L1" } },
				"required": ["root"],
				"type": "object"
			}
		},
		{
			"id": "recursion_required_self_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"properties": { "node": { "$ref": "#/$defs/N" } },
				"$defs": { "N": {
					"type": "object",
					"properties": { "next": { "$ref": "#/$defs/N" } },
					"required": ["next"]
				} }
			},
			"canonical": {}
		},
		{
			"id": "recursion_mutual_required_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"properties": { "root": { "$ref": "#/$defs/A" } },
				"required": ["root"],
				"$defs": {
					"A": {
						"type": "object",
						"properties": { "b": { "$ref": "#/$defs/B" } },
						"required": ["b"]
					},
					"B": {
						"type": "object",
						"properties": { "a": { "$ref": "#/$defs/A" } },
						"required": ["a"]
					}
				}
			},
			"canonical": {}
		},
		{
			"id": "recursion_min_items_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"properties": { "root": { "$ref": "#/$defs/L1" } },
				"required": ["root"],
				"$defs": {
					"L1": {
						"type": "object",
						"properties": { "level2": { "$ref": "#/$defs/L2" } },
						"required": ["level2"]
					},
					"L2": {
						"type": "array",
						"minItems": 1,
						"items": { "$ref": "#/$defs/L1" }
					}
				}
			},
			"canonical": {}
		},
		{
			"id": "recursion_hidden_branch_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"properties": {
					"label": { "type": "string" },
					"loop": { "$ref": "#/$defs/N" }
				},
				"required": ["label", "loop"],
				"$defs": { "N": {
					"type": "object",
					"properties": { "next": { "$ref": "#/$defs/N" } },
					"required": ["next"]
				} }
			},
			"canonical": {}
		},
		{
			"id": "multi_type_items",
			"accepted": true,
			"schema": {
				"additionalProperties": false,
				"properties": { "files": {
					"description": "List of files to read; request related files together when allowed",
					"items": {
						"additionalProperties": false,
						"properties": {
							"line_ranges": {
								"description": "Optional line ranges to read. Each range is a [start, end] tuple with 1-based inclusive line numbers. Use multiple ranges for non-contiguous sections.",
								"items": {
									"items": { "type": "integer" },
									"maxItems": 2,
									"minItems": 2,
									"type": "array"
								},
								"type": ["array", "null"]
							},
							"path": {
								"description": "Path to the file to read, relative to the workspace",
								"type": "string"
							}
						},
						"required": ["path", "line_ranges"],
						"type": "object"
					},
					"minItems": 1,
					"type": "array"
				} },
				"required": ["files"],
				"type": "object"
			},
			"canonical": {
				"additionalProperties": false,
				"properties": { "files": {
					"description": "List of files to read; request related files together when allowed",
					"items": {
						"additionalProperties": false,
						"properties": {
							"line_ranges": {},
							"path": {
								"description": "Path to the file to read, relative to the workspace",
								"type": "string"
							}
						},
						"required": ["path", "line_ranges"],
						"type": "object"
					},
					"minItems": 1,
					"type": "array"
				} },
				"required": ["files"],
				"type": "object"
			}
		},
		{
			"id": "required_undeclared_canonical",
			"accepted": true,
			"schema": {
				"type": "object",
				"additionalProperties": false,
				"properties": {
					"startTime": {
						"type": "string",
						"format": "date-time"
					},
					"endTime": {
						"type": "string",
						"format": "date-time"
					}
				},
				"required": ["start_time", "end_time"]
			},
			"canonical": {
				"type": "object",
				"additionalProperties": false,
				"properties": {
					"startTime": { "type": "string" },
					"endTime": { "type": "string" }
				}
			}
		},
		{
			"id": "ref_with_sibling_type",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "id": {
					"type": "string",
					"$ref": "#/$defs/uuid_str"
				} },
				"$defs": { "uuid_str": {
					"type": "string",
					"minLength": 1
				} },
				"required": ["id"],
				"additionalProperties": false
			},
			"canonical": {
				"type": "object",
				"properties": { "id": { "$ref": "#/$defs/uuid_str" } },
				"$defs": { "uuid_str": {
					"type": "string",
					"minLength": 1
				} },
				"required": ["id"],
				"additionalProperties": false
			}
		},
		{
			"id": "ref_with_description_only",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "automationId": { "$ref": "#/$defs/__schema1" } },
				"$defs": {
					"__schema1": {
						"description": "Automation id. Required for mode=view, mode=update, mode=delete, and mode=suggested_update. Omit for mode=create and mode=suggested_create.",
						"$ref": "#/$defs/__schema2"
					},
					"__schema2": {
						"type": "string",
						"minLength": 1
					}
				},
				"required": ["automationId"],
				"additionalProperties": false
			},
			"canonical": {
				"type": "object",
				"properties": { "automationId": { "$ref": "#/$defs/__schema1" } },
				"$defs": {
					"__schema1": {
						"description": "Automation id. Required for mode=view, mode=update, mode=delete, and mode=suggested_update. Omit for mode=create and mode=suggested_create.",
						"$ref": "#/$defs/__schema2"
					},
					"__schema2": {
						"type": "string",
						"minLength": 1
					}
				},
				"required": ["automationId"],
				"additionalProperties": false
			}
		},
		{
			"id": "enum_without_type_in_anyOf_branch",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "size": { "anyOf": [{ "enum": [
					"1024x1024",
					"1536x1024",
					"auto"
				] }, { "pattern": "^[1-9][0-9]*x[1-9][0-9]*$" }] } }
			},
			"canonical": {
				"properties": { "size": { "anyOf": [{
					"enum": [
						"1024x1024",
						"1536x1024",
						"auto"
					],
					"type": "string"
				}, {
					"pattern": "^[1-9][0-9]*x[1-9][0-9]*$",
					"type": "string"
				}] } },
				"type": "object"
			}
		},
		{
			"id": "pattern_without_type",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "size": { "pattern": "^[1-9][0-9]*x[1-9][0-9]*$" } }
			},
			"canonical": {
				"properties": { "size": {
					"pattern": "^[1-9][0-9]*x[1-9][0-9]*$",
					"type": "string"
				} },
				"type": "object"
			}
		},
		{
			"id": "enum_without_type_at_root",
			"accepted": true,
			"schema": { "enum": ["a", "b"] },
			"canonical": {
				"enum": ["a", "b"],
				"type": "string"
			}
		},
		{
			"id": "enum_without_type_number_values",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "n": { "enum": [1, 2.5] } }
			},
			"canonical": {
				"properties": { "n": {
					"enum": [1, 2.5],
					"type": "number"
				} },
				"type": "object"
			}
		},
		{
			"id": "enum_without_type_boolean_values",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "flag": { "enum": [true, false] } }
			},
			"canonical": {
				"properties": { "flag": {
					"enum": [true, false],
					"type": "boolean"
				} },
				"type": "object"
			}
		},
		{
			"id": "enum_without_type_mixed_values",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": { "enum": ["a", 1] } }
			},
			"canonical": {
				"properties": { "v": {} },
				"type": "object"
			}
		},
		{
			"id": "enum_without_type_non_scalar_values",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": { "enum": [{ "a": 1 }] } }
			},
			"canonical": {
				"properties": { "v": {} },
				"type": "object"
			}
		},
		{
			"id": "enum_without_type_null_values",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "v": { "enum": [null] } }
			},
			"canonical": {
				"properties": { "v": {
					"enum": [null],
					"type": "null"
				} },
				"type": "object"
			}
		},
		{
			"id": "enum_without_type_in_defs_referenced",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": { "S": { "enum": ["a", "b"] } },
				"properties": { "v": { "$ref": "#/$defs/S" } }
			},
			"canonical": {
				"$defs": { "S": {
					"enum": ["a", "b"],
					"type": "string"
				} },
				"properties": { "v": { "$ref": "#/$defs/S" } },
				"type": "object"
			}
		},
		{
			"id": "default_value_is_not_rewritten",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "path": {
					"type": "string",
					"default": { "pattern": "*.go" }
				} }
			},
			"canonical": {
				"properties": { "path": {
					"default": { "pattern": "*.go" },
					"type": "string"
				} },
				"type": "object"
			}
		},
		{
			"id": "properties_table_is_not_a_schema",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": {
					"pattern": { "type": "string" },
					"enum": { "enum": [1, 2] }
				}
			},
			"canonical": {
				"properties": {
					"enum": {
						"enum": [1, 2],
						"type": "number"
					},
					"pattern": { "type": "string" }
				},
				"type": "object"
			}
		},
		{
			"id": "parent_type_beside_typeless_anyof_branches",
			"accepted": true,
			"schema": {
				"type": "object",
				"properties": { "size": {
					"type": "string",
					"description": "d",
					"anyOf": [{ "enum": ["1024x1024", "auto"] }, { "pattern": "^[1-9][0-9]*x[1-9][0-9]*$" }]
				} }
			},
			"canonical": {
				"properties": { "size": {
					"anyOf": [{
						"enum": ["1024x1024", "auto"],
						"type": "string"
					}, {
						"pattern": "^[1-9][0-9]*x[1-9][0-9]*$",
						"type": "string"
					}],
					"description": "d"
				} },
				"type": "object"
			}
		},
		{
			"id": "defs_pattern_without_type",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": { "P": { "pattern": "^a$" } },
				"properties": { "v": { "$ref": "#/$defs/P" } }
			},
			"canonical": {
				"$defs": { "P": {
					"pattern": "^a$",
					"type": "string"
				} },
				"properties": { "v": { "$ref": "#/$defs/P" } },
				"type": "object"
			}
		},
		{
			"id": "defs_anyof_without_type",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": { "Size": { "anyOf": [{ "enum": ["1024x1024", "auto"] }, { "pattern": "^[1-9][0-9]*x[1-9][0-9]*$" }] } },
				"properties": { "size": { "$ref": "#/$defs/Size" } }
			},
			"canonical": {
				"$defs": { "Size": { "anyOf": [{
					"enum": ["1024x1024", "auto"],
					"type": "string"
				}, {
					"pattern": "^[1-9][0-9]*x[1-9][0-9]*$",
					"type": "string"
				}] } },
				"properties": { "size": { "$ref": "#/$defs/Size" } },
				"type": "object"
			}
		},
		{
			"id": "typeless_object_required_terminates",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": { "N": {
					"properties": { "a": { "type": "string" } },
					"required": ["a"]
				} },
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {
				"$defs": { "N": { "properties": { "a": { "type": "string" } } } },
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"],
				"type": "object"
			}
		},
		{
			"id": "typeless_object_optional_cycle",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": { "N": { "properties": { "next": { "$ref": "#/$defs/N" } } } },
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {
				"$defs": { "N": { "properties": { "next": { "$ref": "#/$defs/N" } } } },
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"],
				"type": "object"
			}
		},
		{
			"id": "typeless_array_optional_cycle",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": { "L": { "items": { "$ref": "#/$defs/L" } } },
				"properties": { "l": { "$ref": "#/$defs/L" } },
				"required": ["l"]
			},
			"canonical": {
				"$defs": { "L": { "items": { "$ref": "#/$defs/L" } } },
				"properties": { "l": { "$ref": "#/$defs/L" } },
				"required": ["l"],
				"type": "object"
			}
		},
		{
			"id": "typeless_array_finite_items",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": { "L": {
					"items": { "enum": ["a"] },
					"minItems": 1
				} },
				"properties": { "l": { "$ref": "#/$defs/L" } },
				"required": ["l"]
			},
			"canonical": {
				"$defs": { "L": {
					"items": {
						"enum": ["a"],
						"type": "string"
					},
					"minItems": 1
				} },
				"properties": { "l": { "$ref": "#/$defs/L" } },
				"required": ["l"],
				"type": "object"
			}
		},
		{
			"id": "typeless_object_required_cycle_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"$defs": { "N": {
					"properties": { "next": { "$ref": "#/$defs/N" } },
					"required": ["next"]
				} },
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {}
		},
		{
			"id": "typeless_array_min_items_cycle_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"$defs": { "L": {
					"items": { "$ref": "#/$defs/L" },
					"minItems": 1
				} },
				"properties": { "l": { "$ref": "#/$defs/L" } },
				"required": ["l"]
			},
			"canonical": {}
		},
		{
			"id": "structure_anyof_cycle_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"$defs": {
					"Loop": {
						"type": "object",
						"properties": { "next": { "$ref": "#/$defs/Loop" } },
						"required": ["next"]
					},
					"N": {
						"type": "object",
						"properties": { "x": { "type": "string" } },
						"anyOf": [{ "$ref": "#/$defs/Loop" }]
					}
				},
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {}
		},
		{
			"id": "typeless_structure_anyof_cycle_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"$defs": {
					"Loop": {
						"type": "object",
						"properties": { "next": { "$ref": "#/$defs/Loop" } },
						"required": ["next"]
					},
					"N": {
						"properties": { "x": { "type": "string" } },
						"anyOf": [{ "$ref": "#/$defs/Loop" }]
					}
				},
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {}
		},
		{
			"id": "array_structure_anyof_cycle_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"$defs": {
					"Loop": {
						"type": "object",
						"properties": { "next": { "$ref": "#/$defs/Loop" } },
						"required": ["next"]
					},
					"N": {
						"type": "array",
						"items": { "$ref": "#/$defs/Loop" },
						"minItems": 1,
						"anyOf": [{ "type": "array" }]
					}
				},
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {}
		},
		{
			"id": "structure_anyof_terminating_branch",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": {
					"Loop": {
						"type": "object",
						"properties": { "next": { "$ref": "#/$defs/Loop" } },
						"required": ["next"]
					},
					"N": {
						"type": "object",
						"properties": { "x": { "type": "string" } },
						"anyOf": [{ "$ref": "#/$defs/Loop" }, { "required": ["x"] }]
					}
				},
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {
				"$defs": {
					"Loop": {
						"properties": { "next": { "$ref": "#/$defs/Loop" } },
						"required": ["next"],
						"type": "object"
					},
					"N": { "anyOf": [{ "$ref": "#/$defs/Loop" }, {
						"properties": { "x": { "type": "string" } },
						"required": ["x"],
						"type": "object"
					}] }
				},
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"],
				"type": "object"
			}
		},
		{
			"id": "anyof_and_ref_same_terminating",
			"accepted": true,
			"schema": {
				"type": "object",
				"$defs": {
					"A": { "type": "string" },
					"N": {
						"anyOf": [{ "$ref": "#/$defs/A" }],
						"$ref": "#/$defs/A"
					}
				},
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"]
			},
			"canonical": {
				"$defs": {
					"A": { "type": "string" },
					"N": { "anyOf": [{ "$ref": "#/$defs/A" }] }
				},
				"properties": { "n": { "$ref": "#/$defs/N" } },
				"required": ["n"],
				"type": "object"
			}
		},
		{
			"id": "recursion_additional_properties_key_order_reject",
			"accepted": false,
			"schema": {
				"type": "object",
				"$defs": { "Loop": {
					"type": "object",
					"properties": { "next": { "$ref": "#/$defs/Loop" } },
					"required": ["next"]
				} },
				"additionalProperties": { "type": "string" },
				"properties": { "n": { "$ref": "#/$defs/Loop" } },
				"required": ["n"]
			},
			"canonical": {}
		},
		{
			"id": "unique_items_accepted",
			"accepted": true,
			"schema": {
				"type": "object",
				"additionalProperties": false,
				"properties": { "tags": {
					"type": "array",
					"items": { "type": "string" },
					"uniqueItems": true
				} },
				"required": ["tags"]
			},
			"canonical": {
				"additionalProperties": false,
				"properties": { "tags": {
					"items": { "type": "string" },
					"type": "array"
				} },
				"required": ["tags"],
				"type": "object"
			}
		}
	],
	promptTokens: [
		{
			"id": "assistant_hello",
			"description": "single assistant message, reasoning_effort high, streamed",
			"request": {
				"messages": [{
					"role": "assistant",
					"content": "你好"
				}],
				"max_tokens": 1024,
				"reasoning_effort": "high",
				"temperature": 1,
				"top_p": .95,
				"n": 1
			},
			"expected": 99,
			"vision": false
		},
		{
			"id": "k3_basic_chat",
			"description": "单条 user 消息",
			"request": {
				"messages": [{
					"role": "user",
					"content": "Hello, how are you?"
				}],
				"reasoning_effort": "max"
			},
			"expected": 91,
			"vision": false
		},
		{
			"id": "k3_basic_basic_messages",
			"description": "user + assistant 短对话",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}, {
					"role": "assistant",
					"content": "world"
				}],
				"reasoning_effort": "max"
			},
			"expected": 110,
			"vision": false
		},
		{
			"id": "k3_basic_content_text_whole_encode",
			"description": "system + user 短消息",
			"request": {
				"messages": [{
					"role": "system",
					"content": "hello world"
				}, {
					"role": "user",
					"content": "hi"
				}],
				"reasoning_effort": "max"
			},
			"expected": 99,
			"vision": false
		},
		{
			"id": "k3_basic_multi_turn",
			"description": "system + 多轮对话",
			"request": {
				"messages": [
					{
						"role": "system",
						"content": "You are a helpful assistant."
					},
					{
						"role": "user",
						"content": "What is 2 + 2?"
					},
					{
						"role": "assistant",
						"content": "2 + 2 equals 4."
					},
					{
						"role": "user",
						"content": "Thanks."
					}
				],
				"reasoning_effort": "max"
			},
			"expected": 154,
			"vision": false
		},
		{
			"id": "k3_response_format_response_format_text",
			"description": "response_format=text",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"response_format": { "type": "text" },
				"reasoning_effort": "max"
			},
			"expected": 86,
			"vision": false
		},
		{
			"id": "k3_response_format_response_format_json_object",
			"description": "response_format=json_object",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"response_format": { "type": "json_object" },
				"reasoning_effort": "max"
			},
			"expected": 133,
			"vision": false
		},
		{
			"id": "k3_response_format_response_format_json_schema",
			"description": "response_format=json_schema",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"response_format": {
					"type": "json_schema",
					"json_schema": {
						"name": "answer",
						"schema": {
							"type": "object",
							"properties": { "answer": { "type": "string" } },
							"required": ["answer"]
						}
					}
				},
				"reasoning_effort": "max"
			},
			"expected": 164,
			"vision": false
		},
		{
			"id": "k3_response_format_response_format_tool_choice_required_json_object",
			"description": "tool_choice=required + json_object",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"tools": [{
					"type": "function",
					"function": {
						"name": "foo",
						"description": "The foo function.",
						"parameters": {
							"type": "object",
							"properties": {}
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "bar",
						"description": "The bar function.",
						"parameters": {
							"type": "object",
							"properties": {}
						}
					}
				}],
				"tool_choice": "required",
				"response_format": { "type": "json_object" },
				"reasoning_effort": "max"
			},
			"expected": 262,
			"vision": false
		},
		{
			"id": "k3_response_format_response_format_v1_json_schema",
			"description": "response_format=json_schema（油量计算 schema）",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"response_format": {
					"type": "json_schema",
					"json_schema": {
						"name": "fuel_calculation_result",
						"strict": true,
						"schema": {
							"type": "object",
							"properties": {
								"remaining_liters": {
									"type": "number",
									"description": "剩余油量（升）"
								},
								"remaining_gallons": {
									"type": "number",
									"description": "剩余油量（加仑）"
								},
								"calculation_steps": {
									"type": "array",
									"items": { "type": "string" },
									"description": "计算步骤说明"
								}
							},
							"required": [
								"remaining_liters",
								"remaining_gallons",
								"calculation_steps"
							]
						}
					}
				},
				"reasoning_effort": "max"
			},
			"expected": 223,
			"vision": false
		},
		{
			"id": "k3_tool_choice_allowed_tools",
			"description": "多工具 + tool_choice=required",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"tools": [
					{
						"type": "function",
						"function": {
							"name": "foo",
							"parameters": {
								"type": "object",
								"properties": {}
							}
						}
					},
					{
						"type": "function",
						"function": {
							"name": "bar",
							"parameters": {
								"type": "object",
								"properties": {}
							}
						}
					},
					{
						"type": "function",
						"function": {
							"name": "baz",
							"parameters": {
								"type": "object",
								"properties": {}
							}
						}
					}
				],
				"tool_choice": "required",
				"reasoning_effort": "max"
			},
			"expected": 222,
			"vision": false
		},
		{
			"id": "k3_tool_declare",
			"description": "单工具声明",
			"request": {
				"messages": [{
					"role": "user",
					"content": "What's the weather?"
				}],
				"tools": [{
					"type": "function",
					"function": {
						"name": "weather",
						"description": "Get weather",
						"parameters": {
							"properties": { "location": { "type": "string" } },
							"required": ["location"],
							"type": "object"
						}
					}
				}],
				"reasoning_effort": "max"
			},
			"expected": 161,
			"vision": false
		},
		{
			"id": "k3_tool_none",
			"description": "工具 + tool_choice=none",
			"request": {
				"messages": [{
					"role": "user",
					"content": "What is the weather in Paris?"
				}],
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get the current weather in a given location.",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "The city and state, e.g. San Francisco, CA."
							} },
							"required": ["location"]
						}
					}
				}],
				"tool_choice": "none",
				"reasoning_effort": "max"
			},
			"expected": 227,
			"vision": false
		},
		{
			"id": "k3_tool_message_reordered",
			"description": "并行 tool_calls + 乱序返回的 tool result",
			"request": {
				"messages": [
					{
						"role": "system",
						"content": "你是 Kimi，由 Moonshot AI 提供的人工智能助手，你更擅长中文和英文的对话。你会为用户提供安全，有帮助，准确的回答。同时，你会拒绝一切涉及恐怖主义，种族歧视，黄色暴力等问题的回答。Moonshot AI 为专有名词，不可翻译成其他语言。\n你有一些工具可以调用，你对于问题会先思考是否可以调用工具解决，再发起调用。"
					},
					{
						"role": "user",
						"content": "现在北京和上海穿什么衣服比较合适"
					},
					{
						"role": "assistant",
						"content": "我来帮您查询北京和上海的实时天气，以便给您穿衣建议。\n\n让我先查询两地的当前天气情况：",
						"tool_calls": [{
							"id": "getWeatherOfToday_0",
							"type": "function",
							"function": {
								"name": "getWeatherOfToday",
								"arguments": "{\"location\":\"Beijing, China\",\"unit\":\"c\"}"
							}
						}, {
							"id": "abc",
							"type": "function",
							"function": {
								"name": "getWeatherOfToday",
								"arguments": "{\"location\":\"Shanghai, China\",\"unit\":\"c\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "abc",
						"content": "晴 30摄氏度"
					},
					{
						"role": "tool",
						"tool_call_id": "getWeatherOfToday_0",
						"content": "下雨 20摄氏度"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "CodeRunner",
						"description": "代码执行器，支持运行 python 和 javascript 代码",
						"parameters": {
							"properties": {
								"language": {
									"type": "string",
									"enum": ["python", "javascript"]
								},
								"code": {
									"type": "string",
									"description": "待执行的代码"
								}
							},
							"type": "object"
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "getWeatherOfToday",
						"description": "获取当前天气",
						"parameters": {
							"type": "object",
							"properties": {
								"location": {
									"type": "string",
									"description": "The city and state e.g. San Francisco, CA"
								},
								"unit": {
									"type": "string",
									"enum": ["c", "f"]
								}
							},
							"required": ["location"]
						}
					}
				}],
				"reasoning_effort": "max"
			},
			"expected": 548,
			"vision": false
		},
		{
			"id": "k3_tool_dynamic_tools",
			"description": "动态工具（system 消息内嵌 tools，中文长 prompt）",
			"request": {
				"messages": [
					{
						"role": "system",
						"content": "你是kimi-shell，一个安全、有帮助的AI助手。\n\n今天是: 2024年4月29日"
					},
					{
						"role": "user",
						"content": "葛大爷的车油箱是80升，出发时油量80%，油耗百公里9.5L，开了250公里后，油箱里还有多少加仑的油？"
					},
					{
						"role": "system",
						"tools": [{
							"type": "function",
							"function": {
								"name": "Calculator",
								"description": "计算器，只支持单个算术表达式的求值",
								"parameters": {
									"properties": { "expr": {
										"type": "string",
										"description": "算术表达式，支持四则运算、指数运算、对数函数、三角函数，使用 javascript 语法"
									} },
									"type": "object"
								}
							}
						}]
					}
				],
				"reasoning_effort": "max"
			},
			"expected": 273,
			"vision": false
		},
		{
			"id": "k3_tool_dynamic_tools_not_in_top_level",
			"description": "动态工具 + 顶层 tools 并存",
			"request": {
				"messages": [{
					"role": "system",
					"tools": [{
						"type": "function",
						"function": {
							"name": "Calculator",
							"description": "动态注入的计算器",
							"parameters": {
								"properties": { "expr": { "type": "string" } },
								"type": "object"
							}
						}
					}]
				}, {
					"role": "user",
					"content": "What's the weather and compute 1+1?"
				}],
				"tools": [{
					"type": "function",
					"function": {
						"name": "weather",
						"description": "Get weather",
						"parameters": {
							"properties": { "location": { "type": "string" } },
							"required": ["location"],
							"type": "object"
						}
					}
				}],
				"reasoning_effort": "max"
			},
			"expected": 258,
			"vision": false
		},
		{
			"id": "k3_think_thinking_effort",
			"description": "thinking_effort=high",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"reasoning_effort": "high"
			},
			"expected": 87,
			"vision": false
		},
		{
			"id": "k3_think_thinking_effort_low",
			"description": "thinking_effort=low",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"reasoning_effort": "low"
			},
			"expected": 87,
			"vision": false
		},
		{
			"id": "k3_think_thinking_effort_max",
			"description": "thinking_effort=max",
			"request": {
				"messages": [{
					"role": "user",
					"content": "hello"
				}],
				"reasoning_effort": "max"
			},
			"expected": 86,
			"vision": false
		},
		{
			"id": "k3_think_tools_with_thinking_effort",
			"description": "工具 + thinking_effort=high（生僻字）",
			"request": {
				"messages": [{
					"role": "user",
					"content": "3214567是素数吗?"
				}],
				"tools": [{
					"type": "function",
					"function": {
						"name": "CodeRunner",
						"description": "代码执行器，支持运行 python 和 javascript 代码\n犇猋骉蟲麤毳淼掱焱垚",
						"parameters": {
							"type": "object",
							"properties": {
								"language": {
									"type": "string",
									"enum": ["python", "javascript"]
								},
								"code": {
									"type": "string",
									"description": "代码写在这里"
								}
							}
						}
					}
				}],
				"tool_choice": "required",
				"reasoning_effort": "high"
			},
			"expected": 246,
			"vision": false
		},
		{
			"id": "k3_think_think_channel",
			"description": "单条 assistant（含 reasoning_content）",
			"request": {
				"messages": [{
					"role": "assistant",
					"reasoning_content": "reasoning",
					"content": "answer"
				}],
				"reasoning_effort": "max"
			},
			"expected": 100,
			"vision": false
		},
		{
			"id": "k3_single_turn_think_off",
			"description": "单轮对话（system+user，think-off）",
			"request": {
				"messages": [{
					"role": "system",
					"content": "你是一个简洁、准确的助手。"
				}, {
					"role": "user",
					"content": "你好"
				}],
				"reasoning_effort": "none"
			},
			"expected": 36,
			"vision": false
		},
		{
			"id": "k3_single_turn_think_on",
			"description": "单轮对话（system+user，原 think-on）",
			"request": {
				"messages": [{
					"role": "system",
					"content": "你是一个简洁、准确的助手。"
				}, {
					"role": "user",
					"content": "你好"
				}],
				"reasoning_effort": "max"
			},
			"expected": 103,
			"vision": false
		},
		{
			"id": "k3_multi_turn",
			"description": "多轮对话（user/assistant/user）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "计算 1+1"
					},
					{
						"role": "assistant",
						"content": "2"
					},
					{
						"role": "user",
						"content": "再加 1"
					}
				],
				"reasoning_effort": "max"
			},
			"expected": 128,
			"vision": false
		},
		{
			"id": "k3_tool_single",
			"description": "单工具调用",
			"request": {
				"messages": [{
					"role": "user",
					"content": "北京天气怎么样？"
				}],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 171,
			"vision": false
		},
		{
			"id": "k3_tool_result_followup",
			"description": "工具调用后接 tool result 与追问",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "北京天气怎么样？"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴，气温 26 摄氏度。"
					},
					{
						"role": "user",
						"content": "用一句话总结。"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 277,
			"vision": false
		},
		{
			"id": "k3_tool_parallel",
			"description": "并行工具调用（chat_api 简版请求）",
			"request": {
				"messages": [{
					"role": "user",
					"content": "请同时查询北京天气和北京当前时间。"
				}],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "get_time",
						"description": "Get local time for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 221,
			"vision": false
		},
		{
			"id": "k3_tool_parallel_followup",
			"description": "并行工具调用，tool result 顺序返回",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京天气和时间。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}, {
							"id": "call_time",
							"type": "function",
							"function": {
								"name": "get_time",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴，气温 26 摄氏度。"
					},
					{
						"role": "tool",
						"tool_call_id": "call_time",
						"content": "北京当前时间 09:30。"
					},
					{
						"role": "user",
						"content": "汇总一下。"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "get_time",
						"description": "Get local time for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 381,
			"vision": false
		},
		{
			"id": "k3_tool_parallel_reordered",
			"description": "并行工具调用，tool result 乱序返回",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京天气和时间。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}, {
							"id": "call_time",
							"type": "function",
							"function": {
								"name": "get_time",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_time",
						"content": "北京当前时间 09:30。"
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴，气温 26 摄氏度。"
					},
					{
						"role": "user",
						"content": "汇总一下。"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "get_time",
						"description": "Get local time for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 381,
			"vision": false
		},
		{
			"id": "k3_tool_multistep",
			"description": "多步工具调用（第一步 result 后继续）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "先查北京天气，如果适合出门，再查北京当前时间。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_step_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_step_weather",
						"content": "北京今天晴，气温 26 摄氏度，适合出门。"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "get_time",
						"description": "Get local time for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 321,
			"vision": false
		},
		{
			"id": "k3_tool_complex_schema",
			"description": "复杂 schema 的工具声明（chat_api 简版请求）",
			"request": {
				"messages": [{
					"role": "user",
					"content": "请调用 plan_trip，帮我制定一个北京 2 天行程，预算中等，偏好公园和博物馆，用中文输出。"
				}],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "plan_trip",
						"description": "Create a city trip plan with budget, interests, and detailed constraints",
						"parameters": {
							"type": "object",
							"properties": {
								"city": {
									"type": "string",
									"description": "Destination city"
								},
								"days": {
									"type": "integer",
									"description": "Trip duration in days"
								},
								"budget_level": {
									"type": "string",
									"description": "Budget level for the plan",
									"enum": [
										"low",
										"medium",
										"high"
									]
								},
								"interests": {
									"type": "array",
									"description": "Preferred activities",
									"items": { "type": "string" }
								},
								"constraints": {
									"type": "object",
									"description": "Additional planning constraints",
									"properties": {
										"language": {
											"type": "string",
											"description": "Output language",
											"enum": ["zh", "en"]
										},
										"avoid": {
											"type": "array",
											"description": "Things to avoid in the plan",
											"items": { "type": "string" }
										}
									},
									"required": ["language"]
								}
							},
							"required": [
								"city",
								"days",
								"budget_level",
								"interests",
								"constraints"
							]
						}
					}
				}]
			},
			"expected": 324,
			"vision": false
		},
		{
			"id": "k3_tool_no_params",
			"description": "无参数工具调用",
			"request": {
				"messages": [{
					"role": "user",
					"content": "请调用 flip_coin 工具帮我抛个硬币。"
				}],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "flip_coin",
						"description": "Flip a coin and return heads or tails",
						"parameters": {
							"type": "object",
							"properties": {}
						}
					}
				}]
			},
			"expected": 166,
			"vision": false
		},
		{
			"id": "k3_effort_low",
			"description": "thinking_effort=low",
			"request": {
				"messages": [{
					"role": "system",
					"content": "你是一个简洁、准确的助手。"
				}, {
					"role": "user",
					"content": "你好"
				}],
				"reasoning_effort": "low"
			},
			"expected": 104,
			"vision": false
		},
		{
			"id": "k3_effort_high",
			"description": "thinking_effort=high",
			"request": {
				"messages": [{
					"role": "system",
					"content": "你是一个简洁、准确的助手。"
				}, {
					"role": "user",
					"content": "你好"
				}],
				"reasoning_effort": "high"
			},
			"expected": 104,
			"vision": false
		},
		{
			"id": "k3_effort_max",
			"description": "thinking_effort=max",
			"request": {
				"messages": [{
					"role": "system",
					"content": "你是一个简洁、准确的助手。"
				}, {
					"role": "user",
					"content": "你好"
				}],
				"reasoning_effort": "max"
			},
			"expected": 103,
			"vision": false
		},
		{
			"id": "k3_effort_tools",
			"description": "thinking_effort + tools 排序",
			"request": {
				"messages": [{
					"role": "user",
					"content": "北京天气怎么样？"
				}],
				"reasoning_effort": "high",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 172,
			"vision": false
		},
		{
			"id": "k3_tool_dynamic_midway",
			"description": "dynamic tools（system 消息注入工具）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "先查北京天气。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴。"
					},
					{
						"role": "system",
						"tools": [{
							"type": "function",
							"function": {
								"name": "get_time",
								"description": "Get local time for a city",
								"parameters": {
									"type": "object",
									"properties": { "location": {
										"type": "string",
										"description": "City name"
									} },
									"required": ["location"]
								}
							}
						}]
					},
					{
						"role": "user",
						"content": "再查北京当前时间。"
					}
				],
				"reasoning_effort": "max"
			},
			"expected": 295,
			"vision": false
		},
		{
			"id": "k3_response_format_json_object_weather",
			"description": "response_format=json_object",
			"request": {
				"messages": [{
					"role": "user",
					"content": "用 JSON 返回北京天气，只包含 city 和 weather。"
				}],
				"reasoning_effort": "max",
				"response_format": { "type": "json_object" }
			},
			"expected": 146,
			"vision": false
		},
		{
			"id": "k3_response_format_json_schema_weather",
			"description": "response_format=json_schema",
			"request": {
				"messages": [{
					"role": "user",
					"content": "用 JSON 返回北京天气，字段必须符合给定 schema。"
				}],
				"reasoning_effort": "max",
				"response_format": {
					"type": "json_schema",
					"json_schema": {
						"name": "weather_report",
						"schema": {
							"type": "object",
							"properties": {
								"city": { "type": "string" },
								"weather": { "type": "string" }
							},
							"required": ["city", "weather"]
						}
					}
				}
			},
			"expected": 183,
			"vision": false
		},
		{
			"id": "k3_tool_bad_arguments",
			"description": "tool call arguments 非法 JSON fallback",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "北京天气怎么样？"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_bad_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\""
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_bad_weather",
						"content": "北京今天晴。"
					},
					{
						"role": "user",
						"content": "继续"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 268,
			"vision": false
		},
		{
			"id": "k3_tool_required",
			"description": "tool_choice=required",
			"request": {
				"messages": [{
					"role": "user",
					"content": "北京天气怎么样？"
				}],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}],
				"tool_choice": "required"
			},
			"expected": 207,
			"vision": false
		},
		{
			"id": "k3_tool_choice_none",
			"description": "tool_choice=none",
			"request": {
				"messages": [{
					"role": "user",
					"content": "北京天气怎么样？"
				}],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}],
				"tool_choice": "none"
			},
			"expected": 209,
			"vision": false
		},
		{
			"id": "k3_multi_turn_think_off",
			"description": "多轮对话，think-off，历史 assistant 含 reasoning_content",
			"request": {
				"messages": [
					{
						"role": "system",
						"content": "你是一个简洁、准确的助手。"
					},
					{
						"role": "user",
						"content": "你好"
					},
					{
						"role": "assistant",
						"content": "你好",
						"reasoning_content": "打个招呼吧"
					},
					{
						"role": "user",
						"content": "我有新任务"
					}
				],
				"reasoning_effort": "none"
			},
			"expected": 68,
			"vision": false
		},
		{
			"id": "k3_tool_multistep_think_off",
			"description": "multi-step 工具链（interleaved 结构），think-off",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "先查北京天气，如果适合出门，再查北京当前时间。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "需要先查天气",
						"tool_calls": [{
							"id": "call_step_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_step_weather",
						"content": "北京今天晴，气温 26 摄氏度，适合出门。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "天气好，继续查时间",
						"tool_calls": [{
							"id": "call_step_time",
							"type": "function",
							"function": {
								"name": "get_time",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_step_time",
						"content": "北京当前时间 09:30。"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "get_time",
						"description": "Get local time for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}],
				"reasoning_effort": "none"
			},
			"expected": 329,
			"vision": false
		},
		{
			"id": "k3_tool_arguments_preserve_literals",
			"description": "tool call arguments 非字符串值保留原始字面量（1e2/1.50/嵌套容器不重新序列化）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京未来 3 天的天气。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\",\"precision\":1e2,\"threshold\":1.50,\"tags\":[\"a\",\"b\"],\"options\":{\"unit\":\"c\",\"days\":3}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴。"
					},
					{
						"role": "user",
						"content": "继续"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": {
								"location": { "type": "string" },
								"precision": { "type": "number" },
								"threshold": { "type": "number" },
								"tags": { "type": "array" },
								"options": { "type": "object" }
							},
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 321,
			"vision": false
		},
		{
			"id": "k3_tool_arguments_preserve_nested_spacing",
			"description": "嵌套 object 值保留原始字节（含空格），不规范化",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京天气。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"options\": { \"unit\" : \"c\" , \"days\" : 3 }}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴。"
					},
					{
						"role": "user",
						"content": "继续"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "options": { "type": "object" } }
						}
					}
				}]
			},
			"expected": 275,
			"vision": false
		},
		{
			"id": "k3_tool_arguments_non_object_array",
			"description": "arguments 为合法 JSON 但非 object（数组），走 <json type=\"object\"> 原文块",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京天气。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "[1,2]"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴。"
					},
					{
						"role": "user",
						"content": "继续"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": { "type": "string" } }
						}
					}
				}]
			},
			"expected": 260,
			"vision": false
		},
		{
			"id": "k3_tool_arguments_non_object_scalar",
			"description": "arguments 为合法 JSON 但非 object（标量），走 <json type=\"object\"> 原文块",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京天气。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "123"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴。"
					},
					{
						"role": "user",
						"content": "继续"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": { "type": "string" } }
						}
					}
				}]
			},
			"expected": 256,
			"vision": false
		},
		{
			"id": "k3_tool_arguments_whitespace",
			"description": "纯空白 arguments（\" \"），走 <json type=\"object\"> 原文块而非归一化为空参数",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京天气。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": " "
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴。"
					},
					{
						"role": "user",
						"content": "继续"
					}
				],
				"reasoning_effort": "max",
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": { "type": "string" } }
						}
					}
				}]
			},
			"expected": 256,
			"vision": false
		},
		{
			"id": "k3_think_whitespace_reasoning",
			"description": "纯空白 reasoning_content 保留并渲染进 think 通道（不丢弃）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "你好"
					},
					{
						"role": "assistant",
						"reasoning_content": " ",
						"content": "你好"
					},
					{
						"role": "user",
						"content": "继续"
					}
				],
				"reasoning_effort": "max"
			},
			"expected": 123,
			"vision": false
		},
		{
			"id": "k3_tool_complex_schema_chain",
			"description": "复杂嵌套 schema 的工具声明 + 嵌套 arguments 的调用历史（移植自 tokenism-chatt-regression cases/0062_complex_schema_tool.json，KVV 版 k3_tool_complex_schema 只有声明没有调用历史）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "帮我制定一个北京 2 天行程，预算中等，偏好公园和博物馆，用中文输出。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_trip_plan",
							"type": "function",
							"function": {
								"name": "plan_trip",
								"arguments": "{\"city\":\"北京\",\"days\":2,\"budget_level\":\"medium\",\"interests\":[\"公园\",\"博物馆\"],\"constraints\":{\"language\":\"zh\",\"avoid\":[\"长时间排队\"]}}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_trip_plan",
						"content": "已生成北京 2 天中等预算行程，覆盖公园和博物馆。"
					},
					{
						"role": "user",
						"content": "用三点总结这个行程。"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "plan_trip",
						"description": "Create a city trip plan with budget, interests, and detailed constraints",
						"parameters": {
							"type": "object",
							"properties": {
								"city": {
									"type": "string",
									"description": "Destination city"
								},
								"days": {
									"type": "integer",
									"description": "Trip duration in days"
								},
								"budget_level": {
									"type": "string",
									"description": "Budget level for the plan",
									"enum": [
										"low",
										"medium",
										"high"
									]
								},
								"interests": {
									"type": "array",
									"description": "Preferred activities",
									"items": { "type": "string" }
								},
								"constraints": {
									"type": "object",
									"description": "Additional planning constraints",
									"properties": {
										"language": {
											"type": "string",
											"description": "Output language",
											"enum": ["zh", "en"]
										},
										"avoid": {
											"type": "array",
											"description": "Things to avoid in the plan",
											"items": { "type": "string" }
										}
									},
									"required": ["language"]
								}
							},
							"required": [
								"city",
								"days",
								"budget_level",
								"interests",
								"constraints"
							]
						}
					}
				}],
				"reasoning_effort": "max"
			},
			"expected": 508,
			"vision": false
		},
		{
			"id": "k3_tool_parallel_chain",
			"description": "并行 tool_calls 的完整历史（2 调用 + 2 响应 + 追问），移植自 TR 0027；KVV 版 k3_tool_parallel 只有声明",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "查一下北京天气和时间。"
					},
					{
						"role": "assistant",
						"content": "我来同时查询。",
						"reasoning_content": "两个信息都要查",
						"tool_calls": [{
							"id": "call_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}, {
							"id": "call_time",
							"type": "function",
							"function": {
								"name": "get_time",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_weather",
						"content": "北京今天晴，气温 26 摄氏度。"
					},
					{
						"role": "tool",
						"tool_call_id": "call_time",
						"content": "北京当前时间 09:30。"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "get_time",
						"description": "Get local time for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}]
			},
			"expected": 375,
			"vision": false
		},
		{
			"id": "k3_tool_multistep_chain",
			"description": "多步工具链完整历史（2 轮调用 + 2 响应 + 追问，thinking enabled），移植自 TR 0061；KVV 版 k3_tool_multistep 少一轮",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "先查北京天气，如果适合出门，再查北京当前时间。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_step_weather",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_step_weather",
						"content": "北京今天晴，气温 26 摄氏度，适合出门。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_step_time",
							"type": "function",
							"function": {
								"name": "get_time",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_step_time",
						"content": "北京当前时间 09:30。"
					},
					{
						"role": "user",
						"content": "给出最终建议。"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "get_time",
						"description": "Get local time for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": {
								"type": "string",
								"description": "City name"
							} },
							"required": ["location"]
						}
					}
				}],
				"reasoning_effort": "max"
			},
			"expected": 423,
			"vision": false
		},
		{
			"id": "k3_tool_no_params_chain",
			"description": "无参工具调用历史 + 响应（thinking enabled），移植自 TR 0066；KVV 版 k3_tool_no_params 只有声明",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "请调用 flip_coin 工具帮我抛个硬币。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_flip_coin",
							"type": "function",
							"function": {
								"name": "flip_coin",
								"arguments": "{}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_flip_coin",
						"content": "正面"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "flip_coin",
						"description": "Flip a coin and return heads or tails",
						"parameters": {
							"type": "object",
							"properties": {}
						}
					}
				}],
				"reasoning_effort": "max"
			},
			"expected": 231,
			"vision": false
		},
		{
			"id": "k3_tool_dynamic_tools_chain",
			"description": "message 级动态工具 + 调用历史（5 消息），移植自 TR 0026；KVV 版 k3_tool_dynamic_tools 少调用历史",
			"request": { "messages": [
				{
					"role": "user",
					"content": "先查北京天气。"
				},
				{
					"role": "assistant",
					"content": "好的，先查天气。",
					"reasoning_content": "需要先查天气",
					"tool_calls": [{
						"id": "call_weather",
						"type": "function",
						"function": {
							"name": "get_weather",
							"arguments": "{\"location\":\"北京\"}"
						}
					}]
				},
				{
					"role": "tool",
					"tool_call_id": "call_weather",
					"content": "北京今天晴。"
				},
				{
					"role": "system",
					"tools": [{
						"type": "function",
						"function": {
							"name": "get_time",
							"description": "Get local time for a city",
							"parameters": {
								"type": "object",
								"properties": { "location": {
									"type": "string",
									"description": "City name"
								} },
								"required": ["location"]
							}
						}
					}]
				},
				{
					"role": "user",
					"content": "再查北京当前时间。"
				}
			] },
			"expected": 304,
			"vision": false
		},
		{
			"id": "k3_tool_choice_none_no_tools",
			"description": "tool_choice=none 且不带 tools：参考仍注入 tool-choice 控制消息",
			"request": {
				"messages": [{
					"role": "user",
					"content": "你好"
				}],
				"tool_choice": "none",
				"reasoning_effort": "max"
			},
			"expected": 124,
			"vision": false
		},
		{
			"id": "k3_tool_result_stale_name_rewritten",
			"description": "tool 消息按 tool_call_id 匹配后，name 属性被改写为 matched call 的 function name（stale name 不保留）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "北京天气怎么样？"
					},
					{
						"role": "assistant",
						"content": "",
						"tool_calls": [{
							"id": "call_1",
							"type": "function",
							"function": {
								"name": "get_weather",
								"arguments": "{\"location\":\"北京\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_1",
						"name": "a_much_longer_stale_name",
						"content": "北京今天晴，26 摄氏度。"
					},
					{
						"role": "user",
						"content": "谢谢"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "get_weather",
						"description": "Get weather for a city",
						"parameters": {
							"type": "object",
							"properties": { "location": { "type": "string" } },
							"required": ["location"]
						}
					}
				}],
				"max_tokens": 8,
				"reasoning_effort": "max"
			},
			"expected": 267,
			"vision": false
		},
		{
			"id": "k3_tool_result_matches_recent_turn",
			"description": "跨轮重复 tool_call id 时，tool result 匹配最近一个 assistant 的 tool_calls（function name 取最近轮；两轮 name 的 token 差必须大于 +3 容差才有侦测能力）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "先查天气再查时间。"
					},
					{
						"role": "assistant",
						"content": "",
						"tool_calls": [{
							"id": "dup",
							"type": "function",
							"function": {
								"name": "legacy_lookup_with_a_much_longer_name",
								"arguments": "{}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "dup",
						"content": "第一轮结果。"
					},
					{
						"role": "assistant",
						"content": "",
						"tool_calls": [{
							"id": "dup",
							"type": "function",
							"function": {
								"name": "f_new",
								"arguments": "{}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "dup",
						"content": "第二轮结果。"
					},
					{
						"role": "user",
						"content": "谢谢"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "legacy_lookup_with_a_much_longer_name",
						"description": "Legacy lookup",
						"parameters": {
							"type": "object",
							"properties": {}
						}
					}
				}, {
					"type": "function",
					"function": {
						"name": "f_new",
						"description": "New lookup",
						"parameters": {
							"type": "object",
							"properties": {}
						}
					}
				}],
				"max_tokens": 8,
				"reasoning_effort": "max"
			},
			"expected": 350,
			"vision": false
		},
		{
			"id": "k3_tool_message_text_content_parts_merge",
			"description": "tool 消息纯文本 content parts 合并编码，接缝处字符可组成单 token",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "帮我读一下文件"
					},
					{
						"role": "assistant",
						"content": "",
						"tool_calls": [{
							"id": "Read:0",
							"type": "function",
							"function": {
								"name": "Read",
								"arguments": "{\"path\": \"/tmp/a.txt\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "Read:0",
						"content": [{
							"type": "text",
							"text": "file content,"
						}, {
							"type": "text",
							"text": "<system>1 line read</system>"
						}]
					}
				],
				"thinking": {
					"type": "enabled",
					"effort": "max",
					"keep": "all"
				},
				"max_tokens": 1
			},
			"expected": 179,
			"vision": false
		},
		{
			"id": "k3_vision_01_image_1536x1024",
			"description": "1 landscape image (1536x1024), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [{
						"type": "text",
						"text": "Describe the image set in one short sentence."
					}, {
						"type": "image_url",
						"image_url": {
							"url": "fixture://vision_fixture.png?width=1536&height=1024",
							"detail": "auto"
						}
					}]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 2072,
			"vision": true
		},
		{
			"id": "k3_vision_02_images_1024x1536",
			"description": "2 portrait images (1024x1536), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=1024&height=1536",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=1024&height=1536",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 4117,
			"vision": true
		},
		{
			"id": "k3_vision_03_images_1024x1024",
			"description": "3 square images (1024x1024), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=1024&height=1024",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=1024&height=1024",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=1024&height=1024",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 4164,
			"vision": true
		},
		{
			"id": "k3_vision_04_images_768x512",
			"description": "4 landscape images (768x512), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=768&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=768&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=768&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=768&height=512",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 2187,
			"vision": true
		},
		{
			"id": "k3_vision_05_images_512x768",
			"description": "5 portrait images (512x768), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=768",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=768",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=768",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=768",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=768",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 2727,
			"vision": true
		},
		{
			"id": "k3_vision_06_images_512x512",
			"description": "6 square images (512x512), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=512",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=512&height=512",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 2241,
			"vision": true
		},
		{
			"id": "k3_vision_07_images_384x256",
			"description": "7 landscape images (384x256), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=384&height=256",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=384&height=256",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=384&height=256",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=384&height=256",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=384&height=256",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=384&height=256",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=384&height=256",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 1063,
			"vision": true
		},
		{
			"id": "k3_vision_08_images_256x384",
			"description": "8 portrait images (256x384), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=256&height=384",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 1211,
			"vision": true
		},
		{
			"id": "k3_vision_09_images_128x128",
			"description": "9 square images (128x128), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=128&height=128",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 324,
			"vision": true
		},
		{
			"id": "k3_vision_10_images_64x64",
			"description": "10 square images (64x64), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [
						{
							"type": "text",
							"text": "Describe the image set in one short sentence."
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						},
						{
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=64&height=64",
								"detail": "auto"
							}
						}
					]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 197,
			"vision": true
		},
		{
			"id": "k3_vision_image_then_text_1536x1024",
			"description": "1 landscape image (1536x1024) followed by text, base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [{
						"type": "image_url",
						"image_url": {
							"url": "fixture://vision_fixture.png?width=1536&height=1024",
							"detail": "auto"
						}
					}, {
						"type": "text",
						"text": "Describe the image set in one short sentence."
					}]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 2072,
			"vision": true
		},
		{
			"id": "k3_vision_tool_message_image_content",
			"description": "tool 消息 content 携带 image_url part（参考对 tool 消息同样展开图片占位符）",
			"request": {
				"messages": [
					{
						"role": "user",
						"content": "这张照片里的植物是什么病害？用工具识别一下。"
					},
					{
						"role": "assistant",
						"content": "",
						"reasoning_content": "",
						"tool_calls": [{
							"id": "call_identify",
							"type": "function",
							"function": {
								"name": "identify_plant",
								"arguments": "{\"query\":\"plant disease\"}"
							}
						}]
					},
					{
						"role": "tool",
						"tool_call_id": "call_identify",
						"content": [{
							"type": "text",
							"text": "识别结果配图："
						}, {
							"type": "image_url",
							"image_url": {
								"url": "fixture://vision_fixture.png?width=1536&height=1024",
								"detail": "auto"
							}
						}]
					},
					{
						"role": "user",
						"content": "根据图片说明治疗方案。"
					}
				],
				"tools": [{
					"type": "function",
					"function": {
						"name": "identify_plant",
						"description": "Identify plant species and diseases from a query",
						"parameters": {
							"type": "object",
							"properties": { "query": { "type": "string" } },
							"required": ["query"]
						}
					}
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 2253,
			"vision": true
		},
		{
			"id": "k3_vision_01_image_3584x3584_16384_tokens",
			"description": "1 square image (3584x3584, 16384 media placeholder tokens), base64 PNG",
			"request": {
				"messages": [{
					"role": "user",
					"content": [{
						"type": "text",
						"text": "Describe the image set in one short sentence."
					}, {
						"type": "image_url",
						"image_url": {
							"url": "fixture://vision_fixture.png?width=3584&height=3584",
							"detail": "auto"
						}
					}]
				}],
				"max_tokens": 8,
				"reasoning_effort": "none"
			},
			"expected": 16421,
			"vision": true
		}
	],
	reject: [
		{
			"id": "05563b28-45fe-11f1-99f6-f220bead0468",
			"description": "生产 badcase 精简复现（原始 1224 条消息 / 51 个工具）",
			"messages": [
				{
					"role": "user",
					"content": "请读取相关文件并继续执行任务。"
				},
				{
					"role": "assistant",
					"content": "",
					"tool_calls": [
						{
							"id": "read:0",
							"type": "function",
							"function": {
								"name": "read",
								"arguments": "{}"
							}
						},
						{
							"id": ":1",
							"type": "function",
							"function": { "arguments": "{}" }
						},
						{
							"id": ":2",
							"type": "function",
							"function": { "arguments": "{}" }
						},
						{
							"id": ":3",
							"type": "function",
							"function": { "arguments": "{}" }
						}
					]
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": "read:0"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":1"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":2"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":3"
				}
			],
			"tools": [
				{
					"type": "function",
					"function": {
						"name": "read",
						"description": "Read the contents of a file. Supports text files and images (jpg, png, gif, webp). Images are sent as attachments. For text files, output is truncated to 2000 lines or 50KB (whichever is hit first). Use offset/limit for large files. When you need the full file, continue with offset until complete.",
						"parameters": {
							"properties": {
								"file_path": {
									"description": "Path to the file to read (relative or absolute)",
									"type": "string"
								},
								"limit": {
									"description": "Maximum number of lines to read",
									"type": "number"
								},
								"offset": {
									"description": "Line number to start reading from (1-indexed)",
									"type": "number"
								},
								"path": {
									"description": "Path to the file to read (relative or absolute)",
									"type": "string"
								}
							},
							"required": [],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "edit",
						"description": "Edit a file by replacing exact text. The oldText must match exactly (including whitespace). Use this for precise, surgical edits.",
						"parameters": {
							"properties": {
								"file_path": {
									"description": "Path to the file to edit (relative or absolute)",
									"type": "string"
								},
								"newText": {
									"description": "New text to replace the old text with",
									"type": "string"
								},
								"new_string": {
									"description": "New text to replace the old text with",
									"type": "string"
								},
								"oldText": {
									"description": "Exact text to find and replace (must match exactly)",
									"type": "string"
								},
								"old_string": {
									"description": "Exact text to find and replace (must match exactly)",
									"type": "string"
								},
								"path": {
									"description": "Path to the file to edit (relative or absolute)",
									"type": "string"
								}
							},
							"required": [],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "write",
						"description": "Write content to a file. Creates the file if it doesn't exist, overwrites if it does. Automatically creates parent directories.",
						"parameters": {
							"properties": {
								"content": {
									"description": "Content to write to the file",
									"type": "string"
								},
								"file_path": {
									"description": "Path to the file to write (relative or absolute)",
									"type": "string"
								},
								"path": {
									"description": "Path to the file to write (relative or absolute)",
									"type": "string"
								}
							},
							"required": ["content"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "exec",
						"description": "Execute shell commands with background continuation. Use yieldMs/background to continue later via process tool. Use pty=true for TTY-required commands (terminal UIs, coding agents).",
						"parameters": {
							"properties": {
								"ask": {
									"description": "Exec ask mode (off|on-miss|always).",
									"type": "string"
								},
								"background": {
									"description": "Run in background immediately",
									"type": "boolean"
								},
								"command": {
									"description": "Shell command to execute",
									"type": "string"
								},
								"elevated": {
									"description": "Run on the host with elevated permissions (if allowed)",
									"type": "boolean"
								},
								"env": {
									"patternProperties": { "^(.*)$": { "type": "string" } },
									"type": "object"
								},
								"host": {
									"description": "Exec host (sandbox|gateway|node).",
									"type": "string"
								},
								"node": {
									"description": "Node id/name for host=node.",
									"type": "string"
								},
								"pty": {
									"description": "Run in a pseudo-terminal (PTY) when available (TTY-required CLIs, coding agents)",
									"type": "boolean"
								},
								"security": {
									"description": "Exec security mode (deny|allowlist|full).",
									"type": "string"
								},
								"timeout": {
									"description": "Timeout in seconds (optional, kills process on expiry)",
									"type": "number"
								},
								"workdir": {
									"description": "Working directory (defaults to cwd)",
									"type": "string"
								},
								"yieldMs": {
									"description": "Milliseconds to wait before backgrounding (default 10000)",
									"type": "number"
								}
							},
							"required": ["command"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "process",
						"description": "Manage running exec sessions: list, poll, log, write, send-keys, submit, paste, kill.",
						"parameters": {
							"properties": {
								"action": {
									"description": "Process action",
									"type": "string"
								},
								"bracketed": {
									"description": "Wrap paste in bracketed mode",
									"type": "boolean"
								},
								"data": {
									"description": "Data to write for write",
									"type": "string"
								},
								"eof": {
									"description": "Close stdin after write",
									"type": "boolean"
								},
								"hex": {
									"description": "Hex bytes to send for send-keys",
									"items": { "type": "string" },
									"type": "array"
								},
								"keys": {
									"description": "Key tokens to send for send-keys",
									"items": { "type": "string" },
									"type": "array"
								},
								"limit": {
									"description": "Log length",
									"type": "number"
								},
								"literal": {
									"description": "Literal string for send-keys",
									"type": "string"
								},
								"offset": {
									"description": "Log offset",
									"type": "number"
								},
								"sessionId": {
									"description": "Session id for actions other than list",
									"type": "string"
								},
								"text": {
									"description": "Text to paste for paste",
									"type": "string"
								},
								"timeout": {
									"description": "For poll: wait up to this many milliseconds before returning",
									"minimum": 0,
									"type": "number"
								}
							},
							"required": ["action"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "browser",
						"description": "Control the browser via OpenClaw's browser control server (status/start/stop/profiles/tabs/open/snapshot/screenshot/actions). Profiles: use profile=\"chrome\" for Chrome extension relay takeover (your existing Chrome tabs). Use profile=\"openclaw\" for the isolated openclaw-managed browser. If the user mentions the Chrome extension / Browser Relay / toolbar button / “attach tab”, ALWAYS use profile=\"chrome\" (do not ask which profile). When a node-hosted browser proxy is available, the tool may auto-route to it. Pin a node with node=<id|name> or target=\"node\". Chrome extension relay needs an attached tab: user must click the OpenClaw Browser Relay toolbar icon on the tab (badge ON). If no tab is connected, ask them to attach it. When using refs from snapshot (e.g. e12), keep the same tab: prefer passing targetId from the snapshot response into subsequent actions (act/click/type/etc). For stable, self-resolving refs across calls, use snapshot with refs=\"aria\" (Playwright aria-ref ids). Default refs=\"role\" are role+name-based. Use snapshot+act for UI automation. Avoid act:wait by default; use only in exceptional cases when no reliable UI state exists. target selects browser location (sandbox|host|node). Default: host. Host target allowed.",
						"parameters": {
							"properties": {
								"accept": { "type": "boolean" },
								"action": {
									"enum": [
										"status",
										"start",
										"stop",
										"profiles",
										"tabs",
										"open",
										"focus",
										"close",
										"snapshot",
										"screenshot",
										"navigate",
										"console",
										"pdf",
										"upload",
										"dialog",
										"act"
									],
									"type": "string"
								},
								"button": { "type": "string" },
								"compact": { "type": "boolean" },
								"delayMs": { "type": "number" },
								"depth": { "type": "number" },
								"doubleClick": { "type": "boolean" },
								"element": { "type": "string" },
								"endRef": { "type": "string" },
								"fields": {
									"items": {
										"additionalProperties": true,
										"properties": {},
										"type": "object"
									},
									"type": "array"
								},
								"fn": { "type": "string" },
								"frame": { "type": "string" },
								"fullPage": { "type": "boolean" },
								"height": { "type": "number" },
								"inputRef": { "type": "string" },
								"interactive": { "type": "boolean" },
								"key": { "type": "string" },
								"kind": {
									"enum": [
										"click",
										"type",
										"press",
										"hover",
										"drag",
										"select",
										"fill",
										"resize",
										"wait",
										"evaluate",
										"close"
									],
									"type": "string"
								},
								"labels": { "type": "boolean" },
								"level": { "type": "string" },
								"limit": { "type": "number" },
								"loadState": { "type": "string" },
								"maxChars": { "type": "number" },
								"mode": {
									"enum": ["efficient"],
									"type": "string"
								},
								"modifiers": {
									"items": { "type": "string" },
									"type": "array"
								},
								"node": { "type": "string" },
								"paths": {
									"items": { "type": "string" },
									"type": "array"
								},
								"profile": { "type": "string" },
								"promptText": { "type": "string" },
								"ref": { "type": "string" },
								"refs": {
									"enum": ["role", "aria"],
									"type": "string"
								},
								"request": {
									"properties": {
										"button": { "type": "string" },
										"delayMs": { "type": "number" },
										"doubleClick": { "type": "boolean" },
										"endRef": { "type": "string" },
										"fields": {
											"items": {
												"additionalProperties": true,
												"properties": {},
												"type": "object"
											},
											"type": "array"
										},
										"fn": { "type": "string" },
										"height": { "type": "number" },
										"key": { "type": "string" },
										"kind": {
											"enum": [
												"click",
												"type",
												"press",
												"hover",
												"drag",
												"select",
												"fill",
												"resize",
												"wait",
												"evaluate",
												"close"
											],
											"type": "string"
										},
										"loadState": { "type": "string" },
										"modifiers": {
											"items": { "type": "string" },
											"type": "array"
										},
										"ref": { "type": "string" },
										"selector": { "type": "string" },
										"slowly": { "type": "boolean" },
										"startRef": { "type": "string" },
										"submit": { "type": "boolean" },
										"targetId": { "type": "string" },
										"text": { "type": "string" },
										"textGone": { "type": "string" },
										"timeMs": { "type": "number" },
										"timeoutMs": { "type": "number" },
										"url": { "type": "string" },
										"values": {
											"items": { "type": "string" },
											"type": "array"
										},
										"width": { "type": "number" }
									},
									"required": ["kind"],
									"type": "object"
								},
								"selector": { "type": "string" },
								"slowly": { "type": "boolean" },
								"snapshotFormat": {
									"enum": ["aria", "ai"],
									"type": "string"
								},
								"startRef": { "type": "string" },
								"submit": { "type": "boolean" },
								"target": {
									"enum": [
										"sandbox",
										"host",
										"node"
									],
									"type": "string"
								},
								"targetId": { "type": "string" },
								"targetUrl": { "type": "string" },
								"text": { "type": "string" },
								"textGone": { "type": "string" },
								"timeMs": { "type": "number" },
								"timeoutMs": { "type": "number" },
								"type": {
									"enum": ["png", "jpeg"],
									"type": "string"
								},
								"url": { "type": "string" },
								"values": {
									"items": { "type": "string" },
									"type": "array"
								},
								"width": { "type": "number" }
							},
							"required": ["action"],
							"type": "object"
						}
					}
				}
			],
			"thinking": { "type": "enabled" },
			"origin": {
				"msgCount": 1224,
				"toolCount": 51,
				"promptTokens": 54237
			}
		},
		{
			"id": "275906fd-447e-11f1-bed6-0a5b122d427a",
			"description": "生产 badcase 精简复现（原始 9431 条消息 / 59 个工具）",
			"messages": [
				{
					"role": "user",
					"content": "请读取相关文件并继续执行任务。"
				},
				{
					"role": "assistant",
					"content": "",
					"tool_calls": [
						{
							"id": "read:0",
							"type": "function",
							"function": {
								"name": "read",
								"arguments": "{}"
							}
						},
						{
							"id": ":1",
							"type": "function",
							"function": { "arguments": "{}" }
						},
						{
							"id": ":2",
							"type": "function",
							"function": { "arguments": "{}" }
						},
						{
							"id": ":3",
							"type": "function",
							"function": { "arguments": "{}" }
						}
					]
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": "read:0"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":1"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":2"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":3"
				}
			],
			"tools": [
				{
					"type": "function",
					"function": {
						"name": "read",
						"description": "Read the contents of a file. Supports text files and images (jpg, png, gif, webp). Images are sent as attachments. For text files, output is truncated to 2000 lines or 50KB (whichever is hit first). Use offset/limit for large files. When you need the full file, continue with offset until complete.",
						"parameters": {
							"properties": {
								"file_path": {
									"description": "Path to the file to read (relative or absolute)",
									"type": "string"
								},
								"limit": {
									"description": "Maximum number of lines to read",
									"type": "number"
								},
								"offset": {
									"description": "Line number to start reading from (1-indexed)",
									"type": "number"
								},
								"path": {
									"description": "Path to the file to read (relative or absolute)",
									"type": "string"
								}
							},
							"required": [],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "edit",
						"description": "Edit a file by replacing exact text. The oldText must match exactly (including whitespace). Use this for precise, surgical edits.",
						"parameters": {
							"properties": {
								"file_path": {
									"description": "Path to the file to edit (relative or absolute)",
									"type": "string"
								},
								"newText": {
									"description": "New text to replace the old text with",
									"type": "string"
								},
								"new_string": {
									"description": "New text to replace the old text with",
									"type": "string"
								},
								"oldText": {
									"description": "Exact text to find and replace (must match exactly)",
									"type": "string"
								},
								"old_string": {
									"description": "Exact text to find and replace (must match exactly)",
									"type": "string"
								},
								"path": {
									"description": "Path to the file to edit (relative or absolute)",
									"type": "string"
								}
							},
							"required": [],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "write",
						"description": "Write content to a file. Creates the file if it doesn't exist, overwrites if it does. Automatically creates parent directories.",
						"parameters": {
							"properties": {
								"content": {
									"description": "Content to write to the file",
									"type": "string"
								},
								"file_path": {
									"description": "Path to the file to write (relative or absolute)",
									"type": "string"
								},
								"path": {
									"description": "Path to the file to write (relative or absolute)",
									"type": "string"
								}
							},
							"required": ["content"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "exec",
						"description": "Execute shell commands with background continuation. Use yieldMs/background to continue later via process tool. Use pty=true for TTY-required commands (terminal UIs, coding agents).",
						"parameters": {
							"properties": {
								"ask": {
									"description": "Exec ask mode (off|on-miss|always).",
									"type": "string"
								},
								"background": {
									"description": "Run in background immediately",
									"type": "boolean"
								},
								"command": {
									"description": "Shell command to execute",
									"type": "string"
								},
								"elevated": {
									"description": "Run on the host with elevated permissions (if allowed)",
									"type": "boolean"
								},
								"env": {
									"patternProperties": { "^(.*)$": { "type": "string" } },
									"type": "object"
								},
								"host": {
									"description": "Exec host (sandbox|gateway|node).",
									"type": "string"
								},
								"node": {
									"description": "Node id/name for host=node.",
									"type": "string"
								},
								"pty": {
									"description": "Run in a pseudo-terminal (PTY) when available (TTY-required CLIs, coding agents)",
									"type": "boolean"
								},
								"security": {
									"description": "Exec security mode (deny|allowlist|full).",
									"type": "string"
								},
								"timeout": {
									"description": "Timeout in seconds (optional, kills process on expiry)",
									"type": "number"
								},
								"workdir": {
									"description": "Working directory (defaults to cwd)",
									"type": "string"
								},
								"yieldMs": {
									"description": "Milliseconds to wait before backgrounding (default 10000)",
									"type": "number"
								}
							},
							"required": ["command"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "process",
						"description": "Manage running exec sessions: list, poll, log, write, send-keys, submit, paste, kill.",
						"parameters": {
							"properties": {
								"action": {
									"description": "Process action",
									"type": "string"
								},
								"bracketed": {
									"description": "Wrap paste in bracketed mode",
									"type": "boolean"
								},
								"data": {
									"description": "Data to write for write",
									"type": "string"
								},
								"eof": {
									"description": "Close stdin after write",
									"type": "boolean"
								},
								"hex": {
									"description": "Hex bytes to send for send-keys",
									"items": { "type": "string" },
									"type": "array"
								},
								"keys": {
									"description": "Key tokens to send for send-keys",
									"items": { "type": "string" },
									"type": "array"
								},
								"limit": {
									"description": "Log length",
									"type": "number"
								},
								"literal": {
									"description": "Literal string for send-keys",
									"type": "string"
								},
								"offset": {
									"description": "Log offset",
									"type": "number"
								},
								"sessionId": {
									"description": "Session id for actions other than list",
									"type": "string"
								},
								"text": {
									"description": "Text to paste for paste",
									"type": "string"
								},
								"timeout": {
									"description": "For poll: wait up to this many milliseconds before returning",
									"minimum": 0,
									"type": "number"
								}
							},
							"required": ["action"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "browser",
						"description": "Control the browser via OpenClaw's browser control server (status/start/stop/profiles/tabs/open/snapshot/screenshot/actions). Browser choice: omit profile by default for the isolated OpenClaw-managed browser (`openclaw`). For the logged-in user browser on the local host, prefer profile=\"user\". Use it only when existing logins/cookies matter and the user is present to click/approve any browser attach prompt. Use profile=\"chrome-relay\" only for the Chrome extension / Browser Relay / toolbar-button attach-tab flow, or when the user explicitly asks for the extension relay. If the user mentions the Chrome extension / Browser Relay / toolbar button / “attach tab”, ALWAYS prefer profile=\"chrome-relay\". Otherwise prefer profile=\"user\" over the extension relay for user-browser work. When a node-hosted browser proxy is available, the tool may auto-route to it. Pin a node with node=<id|name> or target=\"node\". User-browser flows need user interaction: profile=\"user\" may require approving a browser attach prompt; profile=\"chrome-relay\" needs the user to click the OpenClaw Browser Relay toolbar icon on the tab (badge ON). If user presence is unclear, ask first. When using refs from snapshot (e.g. e12), keep the same tab: prefer passing targetId from the snapshot response into subsequent actions (act/click/type/etc). For stable, self-resolving refs across calls, use snapshot with refs=\"aria\" (Playwright aria-ref ids). Default refs=\"role\" are role+name-based. Use snapshot+act for UI automation. Avoid act:wait by default; use only in exceptional cases when no reliable UI state exists. target selects browser location (sandbox|host|node). Default: host. Host target allowed.",
						"parameters": {
							"properties": {
								"accept": { "type": "boolean" },
								"action": {
									"enum": [
										"status",
										"start",
										"stop",
										"profiles",
										"tabs",
										"open",
										"focus",
										"close",
										"snapshot",
										"screenshot",
										"navigate",
										"console",
										"pdf",
										"upload",
										"dialog",
										"act"
									],
									"type": "string"
								},
								"button": { "type": "string" },
								"compact": { "type": "boolean" },
								"delayMs": { "type": "number" },
								"depth": { "type": "number" },
								"doubleClick": { "type": "boolean" },
								"element": { "type": "string" },
								"endRef": { "type": "string" },
								"fields": {
									"items": {
										"additionalProperties": true,
										"properties": {},
										"type": "object"
									},
									"type": "array"
								},
								"fn": { "type": "string" },
								"frame": { "type": "string" },
								"fullPage": { "type": "boolean" },
								"height": { "type": "number" },
								"inputRef": { "type": "string" },
								"interactive": { "type": "boolean" },
								"key": { "type": "string" },
								"kind": {
									"enum": [
										"click",
										"type",
										"press",
										"hover",
										"drag",
										"select",
										"fill",
										"resize",
										"wait",
										"evaluate",
										"close"
									],
									"type": "string"
								},
								"labels": { "type": "boolean" },
								"level": { "type": "string" },
								"limit": { "type": "number" },
								"loadState": { "type": "string" },
								"maxChars": { "type": "number" },
								"mode": {
									"enum": ["efficient"],
									"type": "string"
								},
								"modifiers": {
									"items": { "type": "string" },
									"type": "array"
								},
								"node": { "type": "string" },
								"paths": {
									"items": { "type": "string" },
									"type": "array"
								},
								"profile": { "type": "string" },
								"promptText": { "type": "string" },
								"ref": { "type": "string" },
								"refs": {
									"enum": ["role", "aria"],
									"type": "string"
								},
								"request": {
									"properties": {
										"button": { "type": "string" },
										"delayMs": { "type": "number" },
										"doubleClick": { "type": "boolean" },
										"endRef": { "type": "string" },
										"fields": {
											"items": {
												"additionalProperties": true,
												"properties": {},
												"type": "object"
											},
											"type": "array"
										},
										"fn": { "type": "string" },
										"height": { "type": "number" },
										"key": { "type": "string" },
										"kind": {
											"enum": [
												"click",
												"type",
												"press",
												"hover",
												"drag",
												"select",
												"fill",
												"resize",
												"wait",
												"evaluate",
												"close"
											],
											"type": "string"
										},
										"loadState": { "type": "string" },
										"modifiers": {
											"items": { "type": "string" },
											"type": "array"
										},
										"ref": { "type": "string" },
										"selector": { "type": "string" },
										"slowly": { "type": "boolean" },
										"startRef": { "type": "string" },
										"submit": { "type": "boolean" },
										"targetId": { "type": "string" },
										"text": { "type": "string" },
										"textGone": { "type": "string" },
										"timeMs": { "type": "number" },
										"timeoutMs": { "type": "number" },
										"url": { "type": "string" },
										"values": {
											"items": { "type": "string" },
											"type": "array"
										},
										"width": { "type": "number" }
									},
									"required": ["kind"],
									"type": "object"
								},
								"selector": { "type": "string" },
								"slowly": { "type": "boolean" },
								"snapshotFormat": {
									"enum": ["aria", "ai"],
									"type": "string"
								},
								"startRef": { "type": "string" },
								"submit": { "type": "boolean" },
								"target": {
									"enum": [
										"sandbox",
										"host",
										"node"
									],
									"type": "string"
								},
								"targetId": { "type": "string" },
								"targetUrl": { "type": "string" },
								"text": { "type": "string" },
								"textGone": { "type": "string" },
								"timeMs": { "type": "number" },
								"timeoutMs": { "type": "number" },
								"type": {
									"enum": ["png", "jpeg"],
									"type": "string"
								},
								"url": { "type": "string" },
								"values": {
									"items": { "type": "string" },
									"type": "array"
								},
								"width": { "type": "number" }
							},
							"required": ["action"],
							"type": "object"
						}
					}
				}
			],
			"thinking": { "type": "enabled" },
			"origin": {
				"msgCount": 9431,
				"toolCount": 59,
				"promptTokens": 251269
			}
		},
		{
			"id": "c87be7c6-486c-11f1-aac7-4e1eae6eddbd",
			"description": "生产 badcase 精简复现（原始 9346 条消息 / 59 个工具）",
			"messages": [
				{
					"role": "user",
					"content": "请读取相关文件并继续执行任务。"
				},
				{
					"role": "assistant",
					"content": "",
					"tool_calls": [
						{
							"id": "read:0",
							"type": "function",
							"function": {
								"name": "read",
								"arguments": "{}"
							}
						},
						{
							"id": ":1",
							"type": "function",
							"function": { "arguments": "{}" }
						},
						{
							"id": ":2",
							"type": "function",
							"function": { "arguments": "{}" }
						},
						{
							"id": ":3",
							"type": "function",
							"function": { "arguments": "{}" }
						}
					]
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": "read:0"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":1"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":2"
				},
				{
					"role": "tool",
					"content": "Tool  not found",
					"tool_call_id": ":3"
				}
			],
			"tools": [
				{
					"type": "function",
					"function": {
						"name": "read",
						"description": "Read the contents of a file. Supports text files and images (jpg, png, gif, webp). Images are sent as attachments. For text files, output is truncated to 2000 lines or 50KB (whichever is hit first). Use offset/limit for large files. When you need the full file, continue with offset until complete.",
						"parameters": {
							"properties": {
								"file_path": {
									"description": "Path to the file to read (relative or absolute)",
									"type": "string"
								},
								"limit": {
									"description": "Maximum number of lines to read",
									"type": "number"
								},
								"offset": {
									"description": "Line number to start reading from (1-indexed)",
									"type": "number"
								},
								"path": {
									"description": "Path to the file to read (relative or absolute)",
									"type": "string"
								}
							},
							"required": [],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "edit",
						"description": "Edit a file by replacing exact text. The oldText must match exactly (including whitespace). Use this for precise, surgical edits.",
						"parameters": {
							"properties": {
								"file_path": {
									"description": "Path to the file to edit (relative or absolute)",
									"type": "string"
								},
								"newText": {
									"description": "New text to replace the old text with",
									"type": "string"
								},
								"new_string": {
									"description": "New text to replace the old text with",
									"type": "string"
								},
								"oldText": {
									"description": "Exact text to find and replace (must match exactly)",
									"type": "string"
								},
								"old_string": {
									"description": "Exact text to find and replace (must match exactly)",
									"type": "string"
								},
								"path": {
									"description": "Path to the file to edit (relative or absolute)",
									"type": "string"
								}
							},
							"required": [],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "write",
						"description": "Write content to a file. Creates the file if it doesn't exist, overwrites if it does. Automatically creates parent directories.",
						"parameters": {
							"properties": {
								"content": {
									"description": "Content to write to the file",
									"type": "string"
								},
								"file_path": {
									"description": "Path to the file to write (relative or absolute)",
									"type": "string"
								},
								"path": {
									"description": "Path to the file to write (relative or absolute)",
									"type": "string"
								}
							},
							"required": ["content"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "exec",
						"description": "Execute shell commands with background continuation. Use yieldMs/background to continue later via process tool. Use pty=true for TTY-required commands (terminal UIs, coding agents).",
						"parameters": {
							"properties": {
								"ask": {
									"description": "Exec ask mode (off|on-miss|always).",
									"type": "string"
								},
								"background": {
									"description": "Run in background immediately",
									"type": "boolean"
								},
								"command": {
									"description": "Shell command to execute",
									"type": "string"
								},
								"elevated": {
									"description": "Run on the host with elevated permissions (if allowed)",
									"type": "boolean"
								},
								"env": {
									"patternProperties": { "^(.*)$": { "type": "string" } },
									"type": "object"
								},
								"host": {
									"description": "Exec host (sandbox|gateway|node).",
									"type": "string"
								},
								"node": {
									"description": "Node id/name for host=node.",
									"type": "string"
								},
								"pty": {
									"description": "Run in a pseudo-terminal (PTY) when available (TTY-required CLIs, coding agents)",
									"type": "boolean"
								},
								"security": {
									"description": "Exec security mode (deny|allowlist|full).",
									"type": "string"
								},
								"timeout": {
									"description": "Timeout in seconds (optional, kills process on expiry)",
									"type": "number"
								},
								"workdir": {
									"description": "Working directory (defaults to cwd)",
									"type": "string"
								},
								"yieldMs": {
									"description": "Milliseconds to wait before backgrounding (default 10000)",
									"type": "number"
								}
							},
							"required": ["command"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "process",
						"description": "Manage running exec sessions: list, poll, log, write, send-keys, submit, paste, kill.",
						"parameters": {
							"properties": {
								"action": {
									"description": "Process action",
									"type": "string"
								},
								"bracketed": {
									"description": "Wrap paste in bracketed mode",
									"type": "boolean"
								},
								"data": {
									"description": "Data to write for write",
									"type": "string"
								},
								"eof": {
									"description": "Close stdin after write",
									"type": "boolean"
								},
								"hex": {
									"description": "Hex bytes to send for send-keys",
									"items": { "type": "string" },
									"type": "array"
								},
								"keys": {
									"description": "Key tokens to send for send-keys",
									"items": { "type": "string" },
									"type": "array"
								},
								"limit": {
									"description": "Log length",
									"type": "number"
								},
								"literal": {
									"description": "Literal string for send-keys",
									"type": "string"
								},
								"offset": {
									"description": "Log offset",
									"type": "number"
								},
								"sessionId": {
									"description": "Session id for actions other than list",
									"type": "string"
								},
								"text": {
									"description": "Text to paste for paste",
									"type": "string"
								},
								"timeout": {
									"description": "For poll: wait up to this many milliseconds before returning",
									"minimum": 0,
									"type": "number"
								}
							},
							"required": ["action"],
							"type": "object"
						}
					}
				},
				{
					"type": "function",
					"function": {
						"name": "browser",
						"description": "Control the browser via OpenClaw's browser control server (status/start/stop/profiles/tabs/open/snapshot/screenshot/actions). Browser choice: omit profile by default for the isolated OpenClaw-managed browser (`openclaw`). For the logged-in user browser on the local host, prefer profile=\"user\". Use it only when existing logins/cookies matter and the user is present to click/approve any browser attach prompt. Use profile=\"chrome-relay\" only for the Chrome extension / Browser Relay / toolbar-button attach-tab flow, or when the user explicitly asks for the extension relay. If the user mentions the Chrome extension / Browser Relay / toolbar button / “attach tab”, ALWAYS prefer profile=\"chrome-relay\". Otherwise prefer profile=\"user\" over the extension relay for user-browser work. When a node-hosted browser proxy is available, the tool may auto-route to it. Pin a node with node=<id|name> or target=\"node\". User-browser flows need user interaction: profile=\"user\" may require approving a browser attach prompt; profile=\"chrome-relay\" needs the user to click the OpenClaw Browser Relay toolbar icon on the tab (badge ON). If user presence is unclear, ask first. When using refs from snapshot (e.g. e12), keep the same tab: prefer passing targetId from the snapshot response into subsequent actions (act/click/type/etc). For stable, self-resolving refs across calls, use snapshot with refs=\"aria\" (Playwright aria-ref ids). Default refs=\"role\" are role+name-based. Use snapshot+act for UI automation. Avoid act:wait by default; use only in exceptional cases when no reliable UI state exists. target selects browser location (sandbox|host|node). Default: host. Host target allowed.",
						"parameters": {
							"properties": {
								"accept": { "type": "boolean" },
								"action": {
									"enum": [
										"status",
										"start",
										"stop",
										"profiles",
										"tabs",
										"open",
										"focus",
										"close",
										"snapshot",
										"screenshot",
										"navigate",
										"console",
										"pdf",
										"upload",
										"dialog",
										"act"
									],
									"type": "string"
								},
								"button": { "type": "string" },
								"compact": { "type": "boolean" },
								"delayMs": { "type": "number" },
								"depth": { "type": "number" },
								"doubleClick": { "type": "boolean" },
								"element": { "type": "string" },
								"endRef": { "type": "string" },
								"fields": {
									"items": {
										"additionalProperties": true,
										"properties": {},
										"type": "object"
									},
									"type": "array"
								},
								"fn": { "type": "string" },
								"frame": { "type": "string" },
								"fullPage": { "type": "boolean" },
								"height": { "type": "number" },
								"inputRef": { "type": "string" },
								"interactive": { "type": "boolean" },
								"key": { "type": "string" },
								"kind": {
									"enum": [
										"click",
										"type",
										"press",
										"hover",
										"drag",
										"select",
										"fill",
										"resize",
										"wait",
										"evaluate",
										"close"
									],
									"type": "string"
								},
								"labels": { "type": "boolean" },
								"level": { "type": "string" },
								"limit": { "type": "number" },
								"loadState": { "type": "string" },
								"maxChars": { "type": "number" },
								"mode": {
									"enum": ["efficient"],
									"type": "string"
								},
								"modifiers": {
									"items": { "type": "string" },
									"type": "array"
								},
								"node": { "type": "string" },
								"paths": {
									"items": { "type": "string" },
									"type": "array"
								},
								"profile": { "type": "string" },
								"promptText": { "type": "string" },
								"ref": { "type": "string" },
								"refs": {
									"enum": ["role", "aria"],
									"type": "string"
								},
								"request": {
									"properties": {
										"button": { "type": "string" },
										"delayMs": { "type": "number" },
										"doubleClick": { "type": "boolean" },
										"endRef": { "type": "string" },
										"fields": {
											"items": {
												"additionalProperties": true,
												"properties": {},
												"type": "object"
											},
											"type": "array"
										},
										"fn": { "type": "string" },
										"height": { "type": "number" },
										"key": { "type": "string" },
										"kind": {
											"enum": [
												"click",
												"type",
												"press",
												"hover",
												"drag",
												"select",
												"fill",
												"resize",
												"wait",
												"evaluate",
												"close"
											],
											"type": "string"
										},
										"loadState": { "type": "string" },
										"modifiers": {
											"items": { "type": "string" },
											"type": "array"
										},
										"ref": { "type": "string" },
										"selector": { "type": "string" },
										"slowly": { "type": "boolean" },
										"startRef": { "type": "string" },
										"submit": { "type": "boolean" },
										"targetId": { "type": "string" },
										"text": { "type": "string" },
										"textGone": { "type": "string" },
										"timeMs": { "type": "number" },
										"timeoutMs": { "type": "number" },
										"url": { "type": "string" },
										"values": {
											"items": { "type": "string" },
											"type": "array"
										},
										"width": { "type": "number" }
									},
									"required": ["kind"],
									"type": "object"
								},
								"selector": { "type": "string" },
								"slowly": { "type": "boolean" },
								"snapshotFormat": {
									"enum": ["aria", "ai"],
									"type": "string"
								},
								"startRef": { "type": "string" },
								"submit": { "type": "boolean" },
								"target": {
									"enum": [
										"sandbox",
										"host",
										"node"
									],
									"type": "string"
								},
								"targetId": { "type": "string" },
								"targetUrl": { "type": "string" },
								"text": { "type": "string" },
								"textGone": { "type": "string" },
								"timeMs": { "type": "number" },
								"timeoutMs": { "type": "number" },
								"type": {
									"enum": ["png", "jpeg"],
									"type": "string"
								},
								"url": { "type": "string" },
								"values": {
									"items": { "type": "string" },
									"type": "array"
								},
								"width": { "type": "number" }
							},
							"required": ["action"],
							"type": "object"
						}
					}
				}
			],
			"thinking": { "type": "enabled" },
			"origin": {
				"msgCount": 9346,
				"toolCount": 59,
				"promptTokens": 252160
			}
		}
	]
};
kvv_cases_default.walle;
kvv_cases_default.go;
kvv_cases_default.promptTokens;
kvv_cases_default.reject;
export {};
