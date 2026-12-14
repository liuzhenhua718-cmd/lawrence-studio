import copy, json, unittest
from pathlib import Path
from check_project import check
BASE = json.loads((Path(__file__).resolve().parents[1]/'assets/templates/project-record.json').read_text(encoding='utf-8'))

class RecordChecks(unittest.TestCase):
    def setUp(self): self.r=copy.deepcopy(BASE)
    def approved(self):
        self.r['creator_intent'].update(status='confirmed',source='creator answer')
        self.r['direction'].update(status='delegated',source='creator delegation')
        self.r['brief'].update(status='ready',path='brief.md')
        return self.r
    def test_blank_template(self): self.assertEqual(check(self.r),[])
    def test_approval_source(self):
        self.r['creator_intent']['status']='confirmed'; self.assertTrue(check(self.r))
    def test_direction_before_intent(self):
        self.r['direction'].update(status='confirmed',source='answer'); self.assertTrue(check(self.r))
    def test_brief_before_direction(self):
        self.r['brief'].update(status='ready',path='brief.md'); self.assertTrue(check(self.r))
    def test_production_without_request(self):
        self.approved(); self.r['production']['status']='in-progress'; self.assertTrue(check(self.r))
    def test_production_before_gates(self):
        self.r['production'].update(status='in-progress',requested=True); self.assertTrue(check(self.r))
    def test_valid_delegated_build(self):
        self.approved(); self.r['production'].update(status='ready',requested=True); self.assertEqual(check(self.r),[])
    def test_review_without_evidence(self):
        self.r['review']['status']='ready'; self.assertTrue(check(self.r))
    def test_review_with_hard_fail(self):
        self.r['review'].update(status='ready',evidence=['image'],hard_failures=['broken interaction']); self.assertTrue(check(self.r))
    def test_review_with_unverified(self):
        self.r['review'].update(status='ready',evidence=['image'],unverified=['mobile']); self.assertTrue(check(self.r))
    def test_fake_creator_approval(self):
        self.r['review'].update(status='creator-approved',evidence=['image']); self.assertTrue(check(self.r))
    def test_valid_review(self):
        self.r['review'].update(status='ready-for-creator-review',evidence=['image']); self.assertEqual(check(self.r),[])
    def test_publication_checks(self):
        self.r['publication']['published']=True; self.assertTrue(check(self.r))
    def test_valid_publication_record(self):
        self.r['publication'].update(published=True,requested=True,rights_checked=True,private_data_checked=True,verified_url='https://example.test/release'); self.assertEqual(check(self.r),[])
    def test_fake_run_evidence(self):
        self.r['templates']=[{'source':'example','status':'run-verified'}]; self.assertTrue(check(self.r))
    def test_unknown_redistribution_rights(self):
        self.r['research']=[{'source':'example','status':'viewed','reuse':'redistribute','rights':'unknown'}]; self.assertTrue(check(self.r))
    def test_docs_only(self):
        self.r['templates']=[{'source':'example','status':'docs-only'}]; self.assertEqual(check(self.r),[])
if __name__=='__main__': unittest.main(verbosity=2)
