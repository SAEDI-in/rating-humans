"""Rating Humans votes."""
from alembic import op
import sqlalchemy as sa

revision = '0018'
down_revision = '0017'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('human_votes',
        sa.Column('id', sa.Uuid(), primary_key=True),
        sa.Column('identity_id', sa.Uuid(), sa.ForeignKey('identities.id'), nullable=False),
        sa.Column('category', sa.String(30), nullable=False),
        sa.Column('choice', sa.String(20), nullable=False),
        sa.UniqueConstraint('identity_id', 'category', name='uq_human_vote_identity_category'))


def downgrade():
    op.drop_table('human_votes')
