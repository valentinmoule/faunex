import unittest
from summarize import matches, binomial, price

class ScoringTests(unittest.TestCase):
    def test_distinct_species_with_shared_common_name_is_wrong(self):
        self.assertFalse(matches({'sci':'Chrysiptera parasema','name':'Demoiselle'}, {'scientific_name':'Chrysiptera hemicyanea','animal_name':'Demoiselle'}))
    def test_subspecies_counts_at_species_rank(self):
        self.assertTrue(matches({'sci':'Misumena vatia','name':'Araignée crabe'}, {'scientific_name':'Misumena vatia','animal_name':'Misumène variable'}))
    def test_generic_is_not_a_species(self):
        self.assertEqual(binomial('Misumena sp.'),'')
        self.assertFalse(matches({'sci':'Misumena','name':'Araignée'}, {'scientific_name':'Misumena vatia','animal_name':'Misumène variable'}))
    def test_accents_and_empty_names(self):
        self.assertTrue(matches({'name':'Misumene variable'}, {'scientific_name':'Misumena vatia','animal_name':'Misumène variable'}))
        self.assertFalse(matches({}, {'scientific_name':'Misumena vatia','animal_name':''}))
    def test_refused_photo_cannot_count_as_usable_identification(self):
        self.assertFalse(matches({'real':False,'sci':'Misumena vatia','name':'Misumène variable'}, {'scientific_name':'Misumena vatia','animal_name':'Misumène variable'}))
    def test_cached_input_is_not_double_charged(self):
        p={'pricing': {'input': {'text':{'tiers':[{'cost':'.01'}]},'cache_read':{'tiers':[{'cost':'.001'}]}},'output':{'text':{'tiers':[{'cost':'.02'}]}}}}
        self.assertAlmostEqual(price('google/gemini-3.1-flash-lite',{'prompt_tokens':100,'prompt_tokens_details':{'cached_tokens':80},'completion_tokens':10},p),.48)
    def test_anthropic_input_excludes_cache_tokens(self):
        p={'pricing': {'input': {'text':{'tiers':[{'cost':'.01'}]},'cache_read':{'tiers':[{'cost':'.001'}]},'cache_write':{'tiers':[{'cost':'.0125'}]}},'output':{'text':{'tiers':[{'cost':'.02'}]}}}}
        self.assertAlmostEqual(price('anthropic/claude-haiku-5-5',{'input_tokens':20,'cache_read_input_tokens':80,'cache_creation_input_tokens':40,'output_tokens':10},p),.98)

if __name__ == '__main__': unittest.main()
