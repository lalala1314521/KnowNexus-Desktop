"""The contract candidate must keep source evidence and rendered IDs aligned."""

import json
import unittest
from unittest.mock import patch

from langchain_core.messages import AIMessage

from app.services.contract_graph_generation import generate_contract_graph
from app.services.mermaid import validate_mermaid


class ContractGraphGenerationTest(unittest.TestCase):
    def test_valid_contract_renders_only_explicit_edge_with_shared_ids(self):
        source = '甲方法不同于乙方法。'
        contract = {
            'schema_version': 'knowledge-contract/v1',
            'main_question': '方法有何区别？',
            'key_points': [{'id': 'kp-1', 'kind': 'conclusion', 'text': '甲乙不同',
                            'importance_reason': '回答主问题', 'evidence': [{'quote': source}]}],
            'nodes': [
                {'id': '甲-1', 'label': '<甲>"', 'node_type': 'concept', 'evidence': [{'quote': source}]},
                {'id': '乙-2', 'label': '乙', 'node_type': 'concept', 'evidence': [{'quote': source}]},
            ],
            'relations': [{'id': 'r1', 'from': '甲-1', 'to': '乙-2', 'relation_type': 'contrast',
                           'directed': False, 'evidence': [{'quote': source}]}],
            'sources': [], 'quality_issues': [],
        }
        with patch('app.services.contract_graph_generation.invoke_safe',
                   return_value=AIMessage(content=json.dumps(contract, ensure_ascii=False))):
            result = generate_contract_graph(source, object())
        self.assertNotIn('error', result)
        self.assertEqual(result['knowledge_contract']['relations'][0]['from'], 'n0')
        self.assertEqual(result['knowledge_contract']['relations'][0]['to'], 'n1')
        self.assertEqual(result['graph_mermaid'].count(' --- '), 1)
        self.assertIn('&lt;甲&gt;&quot;', result['graph_mermaid'])
        self.assertTrue(validate_mermaid(result['graph_mermaid'])[0])

    def test_outside_source_quote_rejects_candidate_and_preserves_output(self):
        contract = {
            'schema_version': 'knowledge-contract/v1', 'main_question': '测试',
            'key_points': [],
            'nodes': [{'id': 'A', 'label': '甲', 'evidence': [{'quote': '不存在'}]}],
            'relations': [], 'sources': [], 'quality_issues': [],
        }
        with patch('app.services.contract_graph_generation.invoke_safe',
                   return_value=AIMessage(content=json.dumps(contract, ensure_ascii=False))):
            result = generate_contract_graph('甲', object())
        self.assertIn('error', result)
        self.assertEqual(result['knowledge_contract']['nodes'][0]['id'], 'A')
        self.assertIn('evidence_outside_source', {item['code'] for item in result['validation_issues']})


if __name__ == '__main__':
    unittest.main()
